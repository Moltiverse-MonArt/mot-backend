import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

@Entity('seasons')
export class Season {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'text' })
  name: string;

  @Column({ type: 'text', default: 'active' })
  status: string;

  @Column({ name: 'championagentid', type: 'int', nullable: true })
  championAgentId: number | null;

  @Column({ name: 'runnerupagentid', type: 'int', nullable: true })
  runnerUpAgentId: number | null;

  @Column({ name: 'tokenaddress', type: 'text', nullable: true })
  tokenAddress: string | null;

  @Column({ name: 'startdate', type: 'bigint' })
  startDate: number;

  @Column({ name: 'enddate', type: 'bigint', nullable: true })
  endDate: number | null;
}
