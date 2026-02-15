import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SyncState } from './entities/sync-state.entity';
import { SyncQueue } from './entities/sync-queue.entity';
import { BlockchainService } from './blockchain.service';

@Module({
  imports: [TypeOrmModule.forFeature([SyncState, SyncQueue])],
  providers: [BlockchainService],
  exports: [BlockchainService],
})
export class BlockchainModule {}
