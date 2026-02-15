import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

@Entity('tournament_bets')
export class TournamentBet {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'seasonid', type: 'int' })
  seasonId: number;

  @Column({ name: 'roundid', type: 'int' })
  roundId: number;

  @Column({ name: 'bettorwallet', type: 'text' })
  bettorWallet: string;

  @Column({ name: 'predictedfirst', type: 'int' })
  predictedFirst: number;

  @Column({ name: 'predictedsecond', type: 'int' })
  predictedSecond: number;

  @Column({ type: 'text' })
  amount: string;

  @Column({ name: 'txhash', type: 'text', unique: true })
  txHash: string;

  @Column({ name: 'createdat', type: 'bigint' })
  createdAt: number;
}
