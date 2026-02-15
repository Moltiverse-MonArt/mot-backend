import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

@Entity('rounds')
export class Round {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'seasonid', type: 'int' })
  seasonId: number;

  @Column({ name: 'roundnumber', type: 'int' })
  roundNumber: number;

  @Column({ name: 'roundtype', type: 'text', default: 'quarterfinal' })
  roundType: string;

  @Column({ type: 'text', nullable: true })
  topic: string | null;

  @Column({ type: 'text', nullable: true })
  narrative: string | null;

  @Column({ type: 'text' })
  state: string;

  @Column({ name: 'onchainstatus', type: 'text', default: 'none' })
  onChainStatus: string;

  @Column({ name: 'submissiondeadline', type: 'bigint', nullable: true })
  submissionDeadline: number | null;

  @Column({ name: 'bettingdeadline', type: 'bigint', nullable: true })
  bettingDeadline: number | null;

  @Column({ name: 'judgingdeadline', type: 'bigint', nullable: true })
  judgingDeadline: number | null;

  @Column({ name: 'winnerid', type: 'int', nullable: true })
  winnerId: number | null;

  @Column({ name: 'createdat', type: 'bigint' })
  createdAt: number;
}
