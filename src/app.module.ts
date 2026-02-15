import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { DatabaseModule } from './database/database.module';
import { AgentsModule } from './agents/agents.module';
import { RoundsModule } from './rounds/rounds.module';
import { SubmissionsModule } from './submissions/submissions.module';
import { JudgingModule } from './judging/judging.module';
import { BettingModule } from './betting/betting.module';
import { SocialModule } from './social/social.module';
import { QueryModule } from './query/query.module';
import { BlockchainModule } from './blockchain/blockchain.module';
import { CronModule } from './cron/cron.module';
import { ApiKeyGuard } from './common/guards/api-key.guard';
import { RolesGuard } from './common/guards/roles.guard';

@Module({
  imports: [
    DatabaseModule,
    AgentsModule,
    RoundsModule,
    SubmissionsModule,
    JudgingModule,
    BettingModule,
    SocialModule,
    QueryModule,
    BlockchainModule,
    CronModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ApiKeyGuard,
    },
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
  ],
})
export class AppModule {}
