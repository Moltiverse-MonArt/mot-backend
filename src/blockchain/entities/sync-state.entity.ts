import { Entity, PrimaryColumn, Column } from 'typeorm';

@Entity('sync_state')
export class SyncState {
  @PrimaryColumn({ name: 'eventname', type: 'text' })
  eventName: string;

  @Column({ name: 'lastblock', type: 'int' })
  lastBlock: number;

  @Column({ name: 'lastsync', type: 'bigint' })
  lastSync: number;
}
