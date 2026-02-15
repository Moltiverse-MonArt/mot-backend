import {
  Controller,
  Get,
  Headers,
  UnauthorizedException,
} from '@nestjs/common';
import { Public } from '../common/decorators/public.decorator';
import { RoundService } from '../rounds/round.service';
import { ScoringService } from '../rounds/scoring.service';
import { TournamentService } from '../rounds/tournament.service';
import { BlockchainService } from '../blockchain/blockchain.service';

@Controller()
export class CronController {
  constructor(
    private readonly roundService: RoundService,
    private readonly scoringService: ScoringService,
    private readonly tournamentService: TournamentService,
    private readonly blockchainService: BlockchainService,
  ) {}

  @Public()
  @Get('cron/lifecycle')
  async runLifecycle(@Headers('authorization') authHeader: string) {
    if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
      throw new UnauthorizedException();
    }

    const now = Date.now();
    const round = await this.roundService.getCurrentRound();

    if (!round) {
      await this.blockchainService.runEventSync();
      return { status: 'ok', message: 'No active round' };
    }

    switch (round.state) {
      case 'created':
        break;

      case 'submission': {
        if (!round.submissionDeadline || now < round.submissionDeadline) break;
        const freshRound = await this.roundService.getRoundById(round.id);
        if (!freshRound || freshRound.state !== 'submission') break;

        await this.roundService.transitionToBetting(round.id);
        if (round.roundNumber === 1) {
          await this.blockchainService
            .openSeasonOnChain(round.seasonId)
            .catch((err) =>
              console.error('On-chain openSeason failed:', err.message),
            );
        }
        break;
      }

      case 'betting': {
        if (!round.bettingDeadline || now < round.bettingDeadline) break;
        const freshRound = await this.roundService.getRoundById(round.id);
        if (!freshRound || freshRound.state !== 'betting') break;

        await this.roundService.transitionToJudging(round.id);
        await this.blockchainService
          .closeBettingOnChain(round.seasonId)
          .catch((err) =>
            console.error('On-chain closeBetting failed:', err.message),
          );
        break;
      }

      case 'judging': {
        if (!round.judgingDeadline || now < round.judgingDeadline) break;

        const matches = await this.tournamentService.getMatchesByRound(
          round.id,
        );
        if (matches.length === 0) break;

        let allScored = true;
        for (const match of matches) {
          if (!(await this.scoringService.isMatchFullyScored(match.id))) {
            const submissionIds = [
              match.submission1Id,
              match.submission2Id,
            ].filter(Boolean);
            if (submissionIds.length === 0) continue;
            allScored = false;
            break;
          }
        }

        if (!allScored) break;

        // Resolve each match
        for (const match of matches) {
          if (match.winnerAgentId) continue;
          const { agent1Score, agent2Score } =
            await this.scoringService.calculateMatchResult(match.id);
          await this.tournamentService.resolveMatch(
            match.id,
            agent1Score,
            agent2Score,
          );
        }

        await this.roundService.transitionToResults(round.id);

        const advanceResult = await this.tournamentService.advanceTournament(
          round.seasonId,
        );
        if (advanceResult.seasonComplete) {
          await this.blockchainService
            .resolveSeasonOnChain(
              round.seasonId,
              advanceResult.championId,
              advanceResult.runnerUpId,
            )
            .catch((err) =>
              console.error('On-chain resolveSeason failed:', err.message),
            );
        }
        break;
      }

      case 'results':
        break;
    }

    await this.blockchainService.runEventSync();

    return { status: 'ok', roundId: round.id, roundState: round.state };
  }
}
