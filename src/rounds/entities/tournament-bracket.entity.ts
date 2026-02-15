import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

@Entity('tournament_brackets')
export class TournamentBracket {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'seasonid', type: 'int', unique: true })
  seasonId: number;

  @Column({ type: 'text' })
  seeds: string; // JSON array of artist IDs

  @Column({ name: 'championagentid', type: 'int', nullable: true })
  championAgentId: number | null;

  @Column({ name: 'runnerupagentid', type: 'int', nullable: true })
  runnerUpAgentId: number | null;

  @Column({ name: 'createdat', type: 'bigint' })
  createdAt: number;
}
