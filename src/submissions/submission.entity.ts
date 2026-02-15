import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

@Entity('submissions')
export class Submission {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'roundid', type: 'int' })
  roundId: number;

  @Column({ name: 'agentid', type: 'int' })
  agentId: number;

  @Column({ name: 'matchid', type: 'int', nullable: true })
  matchId: number | null;

  @Column({ type: 'text', nullable: true })
  position: string | null;

  @Column({ name: 'imageurl', type: 'text' })
  imageUrl: string;

  @Column({ type: 'text' })
  title: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ type: 'text' })
  nickname: string;

  @Column({ name: 'createdat', type: 'bigint' })
  createdAt: number;
}
