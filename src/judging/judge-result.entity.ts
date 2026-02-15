import { Entity, PrimaryGeneratedColumn, Column, Unique } from 'typeorm';

@Entity('judge_results')
@Unique(['roundId', 'submissionId', 'judgeAgentId'])
export class JudgeResult {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'roundid', type: 'int' })
  roundId: number;

  @Column({ name: 'submissionid', type: 'int' })
  submissionId: number;

  @Column({ name: 'judgeagentid', type: 'int' })
  judgeAgentId: number;

  @Column({ type: 'text' })
  scores: string; // JSON object

  @Column({ type: 'text', nullable: true })
  commentary: string | null;

  @Column({ name: 'finalscore', type: 'double precision' })
  finalScore: number;

  @Column({ name: 'createdat', type: 'bigint' })
  createdAt: number;
}
