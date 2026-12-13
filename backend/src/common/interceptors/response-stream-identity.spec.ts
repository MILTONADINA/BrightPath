/** INV-SEC-236: only Nest's adapter consumes transport objects, never the DTO envelope. */
import {
  Controller,
  Get,
  StreamableFile,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { APP_INTERCEPTOR } from '@nestjs/core';
import request = require('supertest');
import { ResponseInterceptor } from './response.interceptor';

@Controller('transport-fixture')
class TransportFixture {
  @Get()
  file() {
    return new StreamableFile(Buffer.from('test-file'), { type: 'text/plain' });
  }
}

describe('INV-SEC-236 unadmitted transport identity', () => {
  let app: INestApplication;
  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [TransportFixture],
      providers: [{ provide: APP_INTERCEPTOR, useClass: ResponseInterceptor }],
    }).compile();
    app = module.createNestApplication({ logger: false });
    await app.init();
  });
  afterAll(async () => {
    await app?.close();
  });
  it('preserves the StreamableFile for the HTTP adapter rather than serializing internals', async () => {
    const res = await request(app.getHttpServer())
      .get('/transport-fixture')
      .expect(200);
    expect(res.text).toBe('test-file');
    expect(res.headers['content-type']).toContain('text/plain');
    expect(res.text).not.toMatch(/logger|options|stream/);
  });
});
