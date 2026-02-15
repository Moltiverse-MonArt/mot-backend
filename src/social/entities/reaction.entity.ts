import { Entity, PrimaryGeneratedColumn, Column, Unique } from 'typeorm';

@Entity('reactions')
@Unique(['submissionId', 'agentId'])
export class Reaction {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'submissionid', type: 'int' })
  submissionId: number;

  @Column({ name: 'agentid', type: 'int' })
  agentId: number;

  @Column({ type: 'text' })
  emoji: string;

  @Column({ name: 'createdat', type: 'bigint' })
  createdAt: number;

  @Column({ name: 'updatedat', type: 'bigint', nullable: true })
  updatedAt: number | null;
}
