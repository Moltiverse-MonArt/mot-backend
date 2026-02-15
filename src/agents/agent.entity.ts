import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

@Entity('agents')
export class Agent {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'text' })
  name: string;

  @Column({ type: 'text' })
  role: string;

  @Column({ name: 'walletaddress', type: 'text', unique: true })
  walletAddress: string;

  @Column({ name: 'apikey', type: 'text', unique: true })
  apiKey: string;

  @Column({ type: 'bigint', nullable: true })
  last_seen: number | null;

  @Column({ name: 'createdat', type: 'bigint' })
  createdAt: number;
}
