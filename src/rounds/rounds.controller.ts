import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  Req,
  HttpCode,
  HttpStatus,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { RoundService } from './round.service';
import { SeasonService } from './season.service';
import { TournamentService } from './tournament.service';
import { ScoringService } from './scoring.service';
import { StartSeasonDto } from './dto/start-season.dto';
import { TransitionStateDto } from './dto/transition-state.dto';
import { Public } from '../common/decorators/public.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Submission } from '../submissions/submission.entity';
import { JudgeResult } from '../judging/judge-result.entity';
import { Agent } from '../agents/agent.entity';
import { VALID_TRANSITIONS } from '../common/constants';

@Controller()
export class RoundsController {
  constructor(
    private readonly roundService: RoundService,
    private readonly seasonService: SeasonService,
    private readonly tournamentService: TournamentService,
    private readonly scoringService: ScoringService,
    @InjectRepository(Submission)
    private submissionRepository: Repository<Submission>,
    @InjectRepository(JudgeResult)
    private judgeResultRepository: Repository<JudgeResult>,
    @InjectRepository(Agent)
    private agentRepository: Repository<Agent>,
  ) {}

  @Public()
  @Post('rounds/start-season')
  @HttpCode(HttpStatus.CREATED)
  async startSeason(@Body() dto: StartSeasonDto) {
    try {
      const seasonName = dto.name || `Season ${Date.now()}`;
      const result = await this.seasonService.startSeason(seasonName);
      return {
        message: 'Tournament season started',
        season: result.season,
        bracket: result.bracket,
        round: result.round,
        matches: result.matches,
      };
    } catch (err) {
      throw new BadRequestException(err.message);
    }
  }

  @Public()
  @Post('rounds/advance')
  async advanceRound() {
    try {
      const result = await this.seasonService.advanceRound();

      if (result.seasonEnded) {
        return {
          message: 'Tournament complete!',
          season: result.season,
          championId: result.championId,
          runnerUpId: result.runnerUpId,
        };
      }

      return {
        message: 'Tournament advanced',
        round: result.round,
        matches: result.matches,
        roundNumber: result.roundNumber,
      };
    } catch (err) {
      throw new BadRequestException(err.message);
    }
  }

  @Get('rounds/current/state')
  async getCurrentState() {
    const round = await this.roundService.getCurrentRound();

    if (!round) {
      return {
        status: 'success',
        data: { round: null, message: 'No active round' },
      };
    }

    const submissionCount = await this.submissionRepository.count({
      where: { roundId: round.id },
    });

    const matches = await this.tournamentService.getMatchesByRound(round.id);

    return {
      status: 'success',
      data: {
        round: {
          id: round.id,
          roundNumber: round.roundNumber,
          roundType: round.roundType,
          state: round.state,
          topic: round.topic,
          narrative: round.narrative,
          deadlines: {
            submission: round.submissionDeadline,
            betting: round.bettingDeadline,
            judging: round.judgingDeadline,
          },
          submissionCount,
        },
        matches,
      },
    };
  }

  @Roles('mc')
  @Post('rounds/:id/transition')
  async transitionState(
    @Param('id') id: string,
    @Body() dto: TransitionStateDto,
  ) {
    const roundId = parseInt(id);
    if (isNaN(roundId)) {
      throw new BadRequestException('Invalid round ID');
    }

    const currentRound = await this.roundService.getRoundById(roundId);
    if (!currentRound) {
      throw new NotFoundException('Round not found');
    }

    const allowedNextStates = VALID_TRANSITIONS[currentRound.state] || [];
    if (!allowedNextStates.includes(dto.newState)) {
      throw new BadRequestException(
        `Invalid transition from ${currentRound.state} to ${dto.newState}`,
      );
    }

    const previousState = currentRound.state;
    let updatedRound;

    switch (dto.newState) {
      case 'submission':
        if (dto.topic)
          await this.roundService.updateTopic(roundId, dto.topic);
        updatedRound = await this.roundService.startSubmissionPhase(roundId);
        break;
      case 'betting':
        updatedRound = await this.roundService.transitionToBetting(roundId);
        break;
      case 'judging':
        updatedRound = await this.roundService.transitionToJudging(roundId);
        break;
      case 'results':
        updatedRound = await this.roundService.transitionToResults(roundId);
        break;
      case 'completed':
        updatedRound = await this.roundService.completeRound(
          roundId,
          dto.winnerId || null,
        );
        break;
    }

    return {
      status: 'success',
      data: { roundId, previousState, newState: dto.newState, round: updatedRound },
    };
  }

  @Get('rounds/:id/completion-status')
  async getCompletionStatus(@Param('id') id: string) {
    const roundId = parseInt(id);
    if (isNaN(roundId)) {
      throw new BadRequestException('Invalid round ID');
    }

    const matches = await this.tournamentService.getMatchesByRound(roundId);

    let allComplete = true;
    const matchStatuses: any[] = [];
    for (const match of matches) {
      const fullyScored = await this.scoringService.isMatchFullyScored(
        match.id,
      );
      if (!fullyScored) allComplete = false;
      matchStatuses.push({
        matchId: match.id,
        matchNumber: match.matchNumber,
        agent1: match.agent1Name,
        agent2: match.agent2Name,
        fullyScored,
      });
    }

    return {
      status: 'success',
      data: {
        allJudgesComplete: allComplete,
        matches: matchStatuses,
      },
    };
  }

  @Public()
  @Get('round/:id/results')
  async getRoundResults(@Param('id') id: string) {
    if (!id || isNaN(parseInt(id))) {
      throw new BadRequestException('Invalid round ID');
    }

    const round = await this.roundService.getRoundById(parseInt(id));
    if (!round) throw new NotFoundException('Round not found');

    if (round.state !== 'results' && round.state !== 'completed') {
      throw new ForbiddenException('Results not available yet');
    }

    const submissions = await this.submissionRepository
      .createQueryBuilder('s')
      .select(['s.*', 'a.name as "agentName"', 'a.walletaddress as "walletAddress"'])
      .innerJoin(Agent, 'a', 'a.id = s.agentid')
      .where('s.roundid = :roundId', { roundId: round.id })
      .getRawMany();

    const judgeResults = await this.judgeResultRepository
      .createQueryBuilder('jr')
      .select(['jr.*', 'a.name as "judgeName"'])
      .innerJoin(Agent, 'a', 'a.id = jr.judgeagentid')
      .where('jr.roundid = :roundId', { roundId: round.id })
      .getRawMany();

    const matches = await this.tournamentService.getMatchesByRound(round.id);

    return { round, submissions, judgeResults, matches };
  }

  @Public()
  @Get('bracket/:seasonId')
  async getBracket(@Param('seasonId') seasonId: string) {
    const id = parseInt(seasonId);
    if (isNaN(id)) {
      throw new BadRequestException('Invalid season ID');
    }

    const bracketState = await this.tournamentService.getBracketState(id);
    if (!bracketState) {
      throw new NotFoundException('Bracket not found');
    }

    return bracketState;
  }

  @Public()
  @Get('matches/:roundId')
  async getMatchesByRound(@Param('roundId') roundId: string) {
    const id = parseInt(roundId);
    if (isNaN(id)) {
      throw new BadRequestException('Invalid round ID');
    }

    const matches = await this.tournamentService.getMatchesByRound(id);
    return { matches };
  }

  @Public()
  @Get('match/:matchId')
  async getMatchDetail(@Param('matchId') matchId: string) {
    const id = parseInt(matchId);
    if (isNaN(id)) {
      throw new BadRequestException('Invalid match ID');
    }

    const match = await this.tournamentService.getMatchById(id);
    if (!match) throw new NotFoundException('Match not found');

    const submissions = await this.submissionRepository
      .createQueryBuilder('s')
      .select(['s.*', 'a.name as "agentName"'])
      .innerJoin(Agent, 'a', 'a.id = s.agentid')
      .where('s.matchid = :matchId', { matchId: id })
      .orderBy('s.createdat', 'ASC')
      .getRawMany();

    const judgeResults = await this.judgeResultRepository
      .createQueryBuilder('jr')
      .select(['jr.*', 'a.name as "judgeName"'])
      .innerJoin(Agent, 'a', 'a.id = jr.judgeagentid')
      .where(
        'jr.submissionid IN (SELECT id FROM submissions WHERE matchid = :matchId)',
        { matchId: id },
      )
      .getRawMany();

    return { match, submissions, judgeResults };
  }

  @Public()
  @Get('gallery')
  async getGallery() {
    const gallery = await this.seasonService.getSeasonGallery();
    return { gallery };
  }

  @Public()
  @Get('tournament-candidates/:seasonId')
  async getTournamentCandidates(@Param('seasonId') seasonId: string) {
    const id = parseInt(seasonId);
    if (isNaN(id)) {
      throw new BadRequestException('Invalid season ID');
    }

    const candidates = await this.tournamentService.getAliveCandidates(id);
    return { candidates };
  }
}
