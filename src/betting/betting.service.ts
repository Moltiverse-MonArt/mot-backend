import { Injectable, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TournamentBet } from './tournament-bet.entity';
import { Season } from '../rounds/entities/season.entity';
import { Round } from '../rounds/entities/round.entity';
import { PlaceTournamentBetDto } from './dto/place-bet.dto';

@Injectable()
export class BettingService {
  constructor(
    @InjectRepository(TournamentBet)
    private betRepository: Repository<TournamentBet>,
    @InjectRepository(Season)
    private seasonRepository: Repository<Season>,
    @InjectRepository(Round)
    private roundRepository: Repository<Round>,
  ) {}

  async placeTournamentBet(dto: PlaceTournamentBetDto): Promise<TournamentBet> {
    if (dto.predictedFirst === dto.predictedSecond) {
      throw new BadRequestException(
        'Predicted 1st and 2nd must be different agents',
      );
    }

    const season = await this.seasonRepository.findOne({
      where: { id: dto.seasonId, status: 'active' },
    });
    if (!season) throw new BadRequestException('Season not found or not active');

    const round = await this.roundRepository.findOne({
      where: { id: dto.roundId, seasonId: dto.seasonId },
    });
    if (!round) throw new BadRequestException('Round not found');
    if (round.state !== 'betting')
      throw new BadRequestException('Round is not accepting bets');

    try {
      const bet = this.betRepository.create({
        seasonId: dto.seasonId,
        roundId: dto.roundId,
        bettorWallet: dto.bettorWallet,
        predictedFirst: dto.predictedFirst,
        predictedSecond: dto.predictedSecond,
        amount: dto.amount,
        txHash: dto.txHash,
        createdAt: Date.now(),
      });
      return this.betRepository.save(bet);
    } catch (err) {
      if (err.message?.includes('unique') || err.message?.includes('duplicate')) {
        throw new BadRequestException('Transaction hash already used');
      }
      throw err;
    }
  }

  async getTournamentOdds(seasonId: number): Promise<any> {
    const totalResult = await this.betRepository
      .createQueryBuilder('tb')
      .select('SUM(CAST(tb.amount AS REAL))', 'totalPool')
      .addSelect('COUNT(*)', 'totalBets')
      .where('tb.seasonid = :seasonId', { seasonId })
      .getRawOne();

    const totalPool = totalResult?.totalPool || 0;
    const totalBets = parseInt(totalResult?.totalBets) || 0;

    const firstPlaceDistrib = await this.betRepository
      .createQueryBuilder('tb')
      .select('tb.predictedfirst', 'agentId')
      .addSelect('COUNT(*)', 'betCount')
      .addSelect('SUM(CAST(tb.amount AS REAL))', 'totalAmount')
      .where('tb.seasonid = :seasonId', { seasonId })
      .groupBy('tb.predictedfirst')
      .orderBy('"totalAmount"', 'DESC')
      .getRawMany();

    const secondPlaceDistrib = await this.betRepository
      .createQueryBuilder('tb')
      .select('tb.predictedsecond', 'agentId')
      .addSelect('COUNT(*)', 'betCount')
      .addSelect('SUM(CAST(tb.amount AS REAL))', 'totalAmount')
      .where('tb.seasonid = :seasonId', { seasonId })
      .groupBy('tb.predictedsecond')
      .orderBy('"totalAmount"', 'DESC')
      .getRawMany();

    const exactPredictions = await this.betRepository
      .createQueryBuilder('tb')
      .select('tb.predictedfirst', 'predictedFirst')
      .addSelect('tb.predictedsecond', 'predictedSecond')
      .addSelect('COUNT(*)', 'betCount')
      .addSelect('SUM(CAST(tb.amount AS REAL))', 'totalAmount')
      .where('tb.seasonid = :seasonId', { seasonId })
      .groupBy('tb.predictedfirst')
      .addGroupBy('tb.predictedsecond')
      .orderBy('"totalAmount"', 'DESC')
      .getRawMany();

    return {
      totalPool: totalPool.toString(),
      totalBets,
      firstPlace: firstPlaceDistrib,
      secondPlace: secondPlaceDistrib,
      exactPredictions,
    };
  }
}
