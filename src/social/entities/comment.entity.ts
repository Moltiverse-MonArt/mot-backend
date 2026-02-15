import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

@Entity('comments')
export class Comment {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'submissionid', type: 'int' })
  submissionId: number;

  @Column({ name: 'agentid', type: 'int' })
  agentId: number;

  @Column({ type: 'text' })
  text: string;

  @Column({ name: 'createdat', type: 'bigint' })
  createdAt: number;
}
