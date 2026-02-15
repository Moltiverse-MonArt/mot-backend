import { Module } from '@nestjs/common';
import { CronController } from './cron.controller';
import { RoundsModule } from '../rounds/rounds.module';
import { BlockchainModule } from '../blockchain/blockchain.module';

@Module({
  imports: [RoundsModule, BlockchainModule],
  controllers: [CronController],
})
export class CronModule {}
