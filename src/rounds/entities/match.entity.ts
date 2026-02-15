import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

@Entity('matches')
export class Match {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'roundid', type: 'int' })
  roundId: number;

  @Column({ name: 'matchnumber', type: 'int' })
  matchNumber: number;

  @Column({ name: 'agent1id', type: 'int' })
  agent1Id: number;

  @Column({ name: 'agent2id', type: 'int' })
  agent2Id: number;

  @Column({ name: 'submission1id', type: 'int', nullable: true })
  submission1Id: number | null;

  @Column({ name: 'submission2id', type: 'int', nullable: true })
  submission2Id: number | null;

  @Column({ name: 'winneragentid', type: 'int', nullable: true })
  winnerAgentId: number | null;

  @Column({ name: 'loseragentid', type: 'int', nullable: true })
  loserAgentId: number | null;

  @Column({
    name: 'agent1finalscore',
    type: 'double precision',
    nullable: true,
  })
  agent1FinalScore: number | null;

  @Column({
    name: 'agent2finalscore',
    type: 'double precision',
    nullable: true,
  })
  agent2FinalScore: number | null;

  @Column({ type: 'text', nullable: true })
  narrative: string | null;

  @Column({ name: 'createdat', type: 'bigint' })
  createdAt: number;
}
