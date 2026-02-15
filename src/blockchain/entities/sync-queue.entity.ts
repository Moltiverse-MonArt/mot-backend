import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

@Entity('sync_queue')
export class SyncQueue {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'roundid', type: 'int' })
  roundId: number;

  @Column({ type: 'text' })
  operation: string;

  @Column({ type: 'text' })
  params: string; // JSON

  @Column({ name: 'createdat', type: 'bigint' })
  createdAt: number;
}
