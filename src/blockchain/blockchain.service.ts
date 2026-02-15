import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SyncQueue } from './entities/sync-queue.entity';
import { SyncState } from './entities/sync-state.entity';

@Injectable()
export class BlockchainService {
  private readonly logger = new Logger(BlockchainService.name);
  private provider: any = null;
  private wallet: any = null;
  private tournamentContract: any = null;

  constructor(
    @InjectRepository(SyncQueue)
    private syncQueueRepository: Repository<SyncQueue>,
    @InjectRepository(SyncState)
    private syncStateRepository: Repository<SyncState>,
  ) {
    this.initializeBlockchain();
  }

  private initializeBlockchain() {
    const privateKey = process.env.PRIVATE_KEY;
    const contractAddress = process.env.CONTRACT_ADDRESS;
    const rpcUrl = process.env.RPC_URL || 'https://rpc.monad.xyz';

    if (!privateKey || !contractAddress) {
      this.logger.warn(
        'PRIVATE_KEY or CONTRACT_ADDRESS not set. Using fallback mode.',
      );
      return;
    }

    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { ethers } = require('ethers');
      this.provider = new ethers.providers.JsonRpcProvider(rpcUrl, {
        name: 'monad',
        chainId: 143,
      });
      this.wallet = new ethers.Wallet(privateKey, this.provider);

      // Try to load ABI
      let contractABI: any[] = [];
      try {
        contractABI =
          require('../../artifacts/contracts/MOTTournament.sol/MOTTournament.json').abi;
      } catch {
        try {
          contractABI =
            require('../../artifacts/contracts/MOTBetting.sol/MOTBetting.json').abi;
        } catch {
          this.logger.warn('No contract ABI found');
        }
      }

      this.tournamentContract = new ethers.Contract(
        contractAddress,
        contractABI,
        this.wallet,
      );
    } catch (err) {
      this.logger.warn(`Failed to initialize blockchain: ${err.message}`);
    }
  }

  async openSeasonOnChain(
    seasonId: number,
  ): Promise<{ success: boolean; txHash?: string; fallback?: boolean }> {
    if (!this.tournamentContract) {
      this.logger.log(
        `No-op: openSeason (blockchain not configured)`,
      );
      return { success: true, fallback: true };
    }

    try {
      const tx = await this.tournamentContract.openSeason(seasonId, {
        gasLimit: 100000,
      });
      await tx.wait(1);
      return { success: true, txHash: tx.hash };
    } catch (err) {
      this.logger.warn(`Failed to open season ${seasonId}: ${err.message}`);
      await this.queueOperation(seasonId, 'openSeason', { seasonId });
      return { success: true, fallback: true };
    }
  }

  async closeBettingOnChain(
    seasonId: number,
  ): Promise<{ success: boolean; txHash?: string; fallback?: boolean }> {
    if (!this.tournamentContract) {
      return { success: true, fallback: true };
    }

    try {
      const tx = await this.tournamentContract.closeBetting(seasonId, {
        gasLimit: 100000,
      });
      await tx.wait(1);
      return { success: true, txHash: tx.hash };
    } catch (err) {
      this.logger.warn(
        `Failed to close betting for season ${seasonId}: ${err.message}`,
      );
      await this.queueOperation(seasonId, 'closeBetting', { seasonId });
      return { success: true, fallback: true };
    }
  }

  async resolveSeasonOnChain(
    seasonId: number,
    championId: number,
    runnerUpId: number,
  ): Promise<{ success: boolean; txHash?: string; fallback?: boolean }> {
    if (!this.tournamentContract) {
      return { success: true, fallback: true };
    }

    try {
      const tx = await this.tournamentContract.resolveSeason(
        seasonId,
        championId,
        runnerUpId,
        { gasLimit: 150000 },
      );
      await tx.wait(1);
      return { success: true, txHash: tx.hash };
    } catch (err) {
      this.logger.warn(
        `Failed to resolve season ${seasonId}: ${err.message}`,
      );
      await this.queueOperation(seasonId, 'resolveSeason', {
        seasonId,
        championId,
        runnerUpId,
      });
      return { success: true, fallback: true };
    }
  }

  async runEventSync(): Promise<void> {
    if (!this.tournamentContract || !this.provider) return;

    try {
      await this.syncEvents('BetPlaced');
      await this.syncEvents('RoundResolved');
      await this.processSyncQueue();
    } catch (err) {
      this.logger.error(`Event polling error: ${err.message}`);
    }
  }

  private async queueOperation(
    roundId: number,
    operation: string,
    params: any,
  ): Promise<void> {
    const item = this.syncQueueRepository.create({
      roundId,
      operation,
      params: JSON.stringify(params),
      createdAt: Date.now(),
    });
    await this.syncQueueRepository.save(item);
  }

  private async syncEvents(eventName: string): Promise<void> {
    if (!this.tournamentContract || !this.provider) return;

    try {
      const syncState = await this.syncStateRepository.findOne({
        where: { eventName },
      });
      const lastBlock = syncState ? syncState.lastBlock : 0;
      const currentBlock = await this.provider.getBlockNumber();

      if (currentBlock <= lastBlock) return;

      const BATCH_SIZE = 100;
      let processedBlock = lastBlock + 1;

      while (processedBlock <= currentBlock) {
        const toBlock = Math.min(processedBlock + BATCH_SIZE - 1, currentBlock);

        try {
          const events = await this.tournamentContract.queryFilter(
            this.tournamentContract.filters[eventName](),
            processedBlock,
            toBlock,
          );

          // Update sync state
          await this.syncStateRepository.upsert(
            {
              eventName,
              lastBlock: toBlock,
              lastSync: Date.now(),
            },
            ['eventName'],
          );

          processedBlock = toBlock + 1;

          if (events.length > 0) {
            this.logger.log(
              `${eventName}: ${events.length} events in blocks ${processedBlock}-${toBlock}`,
            );
          }
        } catch (err) {
          this.logger.error(
            `Failed to sync ${eventName} for blocks ${processedBlock}-${toBlock}: ${err.message}`,
          );
          break;
        }
      }
    } catch (err) {
      this.logger.error(`Error syncing ${eventName}: ${err.message}`);
    }
  }

  private async processSyncQueue(): Promise<void> {
    if (!this.tournamentContract) return;

    const items = await this.syncQueueRepository.find({
      order: { id: 'ASC' },
    });

    for (const item of items) {
      try {
        const params = JSON.parse(item.params);
        let tx: any;

        switch (item.operation) {
          case 'openSeason':
            tx = await this.tournamentContract.openSeason(params.seasonId, {
              gasLimit: 100000,
            });
            break;
          case 'closeBetting':
            tx = await this.tournamentContract.closeBetting(params.seasonId, {
              gasLimit: 100000,
            });
            break;
          case 'resolveSeason':
            tx = await this.tournamentContract.resolveSeason(
              params.seasonId,
              params.championId,
              params.runnerUpId,
              { gasLimit: 150000 },
            );
            break;
          default:
            this.logger.warn(`Unknown operation: ${item.operation}`);
            continue;
        }

        await tx.wait(1);
        await this.syncQueueRepository.delete(item.id);
        this.logger.log(
          `Processed sync queue: ${item.operation} for round ${item.roundId}`,
        );
      } catch (err) {
        this.logger.error(
          `Failed to process sync queue item ${item.id}: ${err.message}`,
        );
      }
    }
  }
}
