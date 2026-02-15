import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { AllExceptionsFilter } from '../src/common/filters/http-exception.filter';

/**
 * API Compatibility E2E Tests
 *
 * These tests verify that the NestJS API responds with the exact same
 * format that the agents (MC, Judge A, Judge B) expect.
 *
 * CRITICAL: Agents are running 24/7 on EC2 and depend on these response shapes.
 */
describe('API Compatibility (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({ transform: true, whitelist: true }),
    );
    app.useGlobalFilters(new AllExceptionsFilter());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('POST /api/register', () => {
    it('should return agent with apiKey on success', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/register')
        .send({
          name: 'TestAgent',
          role: 'artist',
          walletAddress: '0x' + '1'.repeat(40),
        });

      // Format: { success: true, agent: { id, name, role, walletAddress, apiKey } }
      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.agent).toBeDefined();
      expect(res.body.agent.id).toBeDefined();
      expect(res.body.agent.name).toBe('TestAgent');
      expect(res.body.agent.role).toBe('artist');
      expect(res.body.agent.walletAddress).toBe('0x' + '1'.repeat(40));
      expect(res.body.agent.apiKey).toMatch(/^aw_/);
    });

    it('should return 409 on duplicate wallet', async () => {
      await request(app.getHttpServer())
        .post('/api/register')
        .send({
          name: 'Dup1',
          role: 'artist',
          walletAddress: '0x' + '2'.repeat(40),
        });

      const res = await request(app.getHttpServer())
        .post('/api/register')
        .send({
          name: 'Dup2',
          role: 'artist',
          walletAddress: '0x' + '2'.repeat(40),
        });

      expect(res.status).toBe(409);
    });

    it('should return 400 on invalid role', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/register')
        .send({
          name: 'BadRole',
          role: 'invalid',
          walletAddress: '0x' + '3'.repeat(40),
        });

      expect(res.status).toBe(400);
    });
  });

  describe('POST /api/heartbeat', () => {
    let apiKey: string;

    beforeAll(async () => {
      const res = await request(app.getHttpServer())
        .post('/api/register')
        .send({
          name: 'HeartbeatAgent',
          role: 'mc',
          walletAddress: '0x' + '4'.repeat(40),
        });
      apiKey = res.body.agent.apiKey;
    });

    it('should return success with last_seen', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/heartbeat')
        .set('X-API-Key', apiKey);

      // Format: { status: "success", data: { last_seen } }
      expect(res.status).toBe(201);
      expect(res.body.status).toBe('success');
      expect(res.body.data).toBeDefined();
      expect(res.body.data.last_seen).toBeDefined();
      expect(typeof res.body.data.last_seen).toBe('number');
    });

    it('should return 401 without API key', async () => {
      const res = await request(app.getHttpServer()).post('/api/heartbeat');
      expect(res.status).toBe(401);
    });
  });

  describe('GET /api/agents/health', () => {
    it('should return agent health status', async () => {
      const res = await request(app.getHttpServer()).get('/api/agents/health');

      // Format: { status: "success", data: { agents: [...], timestamp } }
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('success');
      expect(res.body.data.agents).toBeDefined();
      expect(Array.isArray(res.body.data.agents)).toBe(true);
      expect(res.body.data.timestamp).toBeDefined();
    });
  });

  describe('GET /api/rounds/current/state', () => {
    let apiKey: string;

    beforeAll(async () => {
      const res = await request(app.getHttpServer())
        .post('/api/register')
        .send({
          name: 'StateChecker',
          role: 'judge',
          walletAddress: '0x' + '5'.repeat(40),
        });
      apiKey = res.body.agent.apiKey;
    });

    it('should return round state or no active round', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/rounds/current/state')
        .set('X-API-Key', apiKey);

      // Format: { status: "success", data: { round, matches } }
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('success');
      expect(res.body.data).toBeDefined();

      if (res.body.data.round === null) {
        expect(res.body.data.message).toBe('No active round');
      } else {
        expect(res.body.data.round.id).toBeDefined();
        expect(res.body.data.round.state).toBeDefined();
        expect(res.body.data.round.deadlines).toBeDefined();
        expect(res.body.data.matches).toBeDefined();
      }
    });
  });

  describe('Authentication', () => {
    it('should reject request without API key for protected endpoint', async () => {
      const res = await request(app.getHttpServer()).post('/api/heartbeat');
      expect(res.status).toBe(401);
    });

    it('should reject request with invalid API key', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/heartbeat')
        .set('X-API-Key', 'invalid_key');
      expect(res.status).toBe(401);
    });

    it('should allow public endpoints without API key', async () => {
      const res = await request(app.getHttpServer()).get('/api/agents/health');
      expect(res.status).toBe(200);
    });
  });
});
