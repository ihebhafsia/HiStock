import { VersioningType } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Server } from 'node:http';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';
import { RedisService } from '../src/infrastructure/redis/redis.service';

describe('health endpoints', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue({ ping: jest.fn().mockResolvedValue(undefined) })
      .overrideProvider(RedisService)
      .useValue({ ping: jest.fn().mockResolvedValue(undefined) })
      .compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/v1/health reports dependencies', async () => {
    const response = await request(app.getHttpServer() as Server)
      .get('/api/v1/health')
      .expect(200);
    expect(response.body).toMatchObject({
      status: 'ok',
      service: 'histock-api',
      version: '1',
      dependencies: { database: 'up', redis: 'up' },
    });
  });

  it('GET /api/v1/health/live is dependency-free', async () => {
    const response = await request(app.getHttpServer() as Server)
      .get('/api/v1/health/live')
      .expect(200);
    expect(response.body).toMatchObject({ status: 'ok', service: 'histock-api' });
  });
});
