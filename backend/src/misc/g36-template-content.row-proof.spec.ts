import type { CanActivate, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';
import { MiscSmsTemplatesController } from './misc-sms-templates.controller';
import { MiscSmsTemplatesService } from './misc-sms-templates.service';

/**
 * Preflight G3.6, one route of "validation is DTO/field specific; rich text has
 * one reviewed allowlist sanitizer": `POST sms/templates` with the real global
 * pipe, DTO, service and markup allowlist sanitizer. Session and role guards
 * are replaced; the Prisma port records what would be stored.
 *
 * The stored form is checked by grammar, not by a list of bad strings: once the
 * bare allowlisted tags are removed no angle bracket is left, so no HTML parser
 * can read another element or attribute out of it.
 *
 * Not proven here: the callers that cut at 10,000 characters, the second
 * (structured document) sanitizer, an independent review, or provider bytes.
 */

const USER = '20000000-0000-4000-8000-000000000036';
const TENANT = '30000000-0000-4000-8000-000000000036';
const BARE_ALLOWED_TAG = /<\/?(?:b|strong|i|em|br|p|ul|ol|li)>/g;

const FRAGMENTS = [
  '<',
  '>',
  '/',
  ' ',
  '"',
  "'",
  '=',
  '!--',
  '&',
  'a',
  'b',
  'p',
  'br',
  'li',
  'script',
  'style',
  'svg',
  'img',
  'onerror',
  'javascript:',
  '\u0000',
  '\u0001',
  '\u202e',
  '\n',
];

/** Deterministic hostile markup: the same 150 strings on every run. */
function hostileContent(): string[] {
  let seed = 36;
  const next = (bound: number) => {
    seed = (seed * 48271) % 2147483647;
    return seed % bound;
  };
  return Array.from({ length: 150 }, () =>
    Array.from(
      { length: 4 + next(60) },
      () => FRAGMENTS[next(FRAGMENTS.length)],
    ).join(''),
  ).filter((content) => content.length > 0);
}

const admitted: CanActivate = {
  canActivate(context) {
    context.switchToHttp().getRequest<{ user?: object }>().user = {
      sub: USER,
    };
    return true;
  },
};

describe('G3.6 stored template content', () => {
  let app: INestApplication;
  const create = jest.fn(async ({ data }: { data: { content: string } }) => ({
    id: 'template',
    tenant_id: TENANT,
    name: 'n',
    category: null,
    is_active: true,
    created_at: null,
    updated_at: null,
    content: data.content,
  }));

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [MiscSmsTemplatesController],
      providers: [
        MiscSmsTemplatesService,
        {
          provide: PrismaService,
          useValue: {
            profiles: { findUnique: async () => ({ tenant_id: TENANT }) },
            sms_templates: { create },
          },
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue(admitted)
      .overrideGuard(RolesGuard)
      .useValue(admitted)
      .compile();
    app = module.createNestApplication({ logger: false });
    app.useGlobalPipes(new BrightPathValidationPipe());
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  const post = (body: object) =>
    request(app.getHttpServer()).post('/sms/templates').send(body);

  it('G3.6 BP-COMMS-MESSAGE-LIFECYCLE-001 the SMS template route refuses unknown, mistyped and over-long fields before any write and stores hostile markup only as text entities and bare allowlisted tags', async () => {
    for (const body of [
      { name: 'n', content: 'x', tenant_id: USER },
      { name: 'n', content: ['x'] },
      { name: 'n', content: 'x'.repeat(2001) },
      { name: 'n'.repeat(201), content: 'x' },
    ]) {
      expect((await post(body)).status).toBe(400);
    }
    expect(create).not.toHaveBeenCalled();

    const known =
      '<b onclick="alert(1)">Fees</b><img src=x onerror=alert(1)> 2 < 3';
    const stored = await post({ name: 'n', content: known });
    expect(stored.status).toBe(201);
    expect((stored.body as { content: string }).content).toBe(
      '<b>Fees</b> 2 &lt; 3',
    );

    let withTags = 0;
    for (const content of hostileContent()) {
      const res = await post({ name: 'n', content });
      expect(res.status).toBe(201);
      const out = (res.body as { content: string }).content;
      if (out.match(BARE_ALLOWED_TAG)) withTags += 1;
      expect({
        content,
        left: out.replace(BARE_ALLOWED_TAG, '').match(/[<>]/g),
      }).toEqual({ content, left: null });
    }
    // The corpus really did produce kept tags, so the check is not vacuous.
    expect(withTags).toBeGreaterThan(0);
  }, 60_000);
});
