import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Logger, NotFoundException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';
import type { EmailService } from '../communication/email/email.service';
import type { RedirectAllowlistService } from '../common/security-content/redirect-allowlist.service';
import { SignupIntentsService } from './signup-intents.service';
import { SignupIntentsController } from './signup-intents.controller';
import { OnboardingInvitationsController } from '../onboarding/onboarding-invitations.controller';
import { InvitationPreviewBodyService } from '../onboarding/invitation-preview-body.service';
import { InvitationPreviewBodyController } from '../onboarding/invitation-preview-body.controller';
import { hashInvitationToken } from '../onboarding/invitation-token.helper';
import { TertiaryCertificateVerificationService } from '../tertiary/tertiary-certificate-verification.service';
import { TertiaryCertificateVerificationController } from '../tertiary/tertiary-certificate-verification.controller';
import type { TertiaryIssuerSigner } from '../tertiary/tertiary-ports';

/**
 * Preflight G2.5 ("small mutation-proven TCB, no tenant effects"), the
 * TOKEN_BOUND class pinned in public-surface-allowlist.G25.spec.ts: the five
 * @Public() routes whose only authority is a server-issued secret (or a
 * content address). Behavioural proof, per route, through the real controller
 * and service over a Prisma double that RECORDS every model, operation and
 * where it receives:
 *  - no route writes any tenant-scoped model; the only write is the
 *    tenant-less signup_intents resend stamp of the one matched pending row;
 *  - a forged/unknown secret reads nothing beyond the one lookup and returns
 *    the route's generic answer; the raw invitation token never reaches a
 *    where (only its keyed digest);
 *  - a valid secret reads only the row it binds, and tenant reads carry that
 *    row's own tenant, never a caller-chosen one.
 * Invitation ACCEPTANCE is not public: POST /identity/invitations/accept is
 * authenticated and the legacy POST /onboarding/invitation/accept answers the
 * registered disabled refusal (identity-FR-005-O-21-2 inventory spec).
 */

process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'test-key-g25-token';

type Row = Record<string, unknown>;
type Call = { model: string; op: string; where?: Row; data?: Row };

const WRITE_OPS = new Set([
  'create',
  'createMany',
  'update',
  'updateMany',
  'upsert',
  'delete',
  'deleteMany',
]);

/** Prisma double: answers from `answers[model.op]`, records every call. */
function recordingPrisma(answers: Record<string, unknown> = {}) {
  const calls: Call[] = [];
  const prisma = new Proxy(
    {},
    {
      get: (_t, model) => {
        if (typeof model !== 'string') return undefined;
        if (model.startsWith('$'))
          return () => {
            calls.push({ model, op: 'raw' });
            return Promise.resolve(0);
          };
        return new Proxy(
          {},
          {
            get: (_m, op) => (args?: { where?: Row; data?: Row }) => {
              const name = String(op);
              calls.push({
                model,
                op: name,
                where: args?.where,
                data: args?.data,
              });
              const answer = answers[`${model}.${name}`];
              return Promise.resolve(
                typeof answer === 'function'
                  ? (answer as (a: unknown) => unknown)(args)
                  : (answer ?? (name === 'findMany' ? [] : null)),
              );
            },
          },
        );
      },
    },
  ) as PrismaService;
  const writes = () =>
    calls.filter((c) => WRITE_OPS.has(c.op) || c.op === 'raw');
  return { prisma, calls, writes };
}

const schema = readFileSync(
  join(__dirname, '../../prisma/schema.prisma'),
  'utf8',
);
const modelBody = (name: string): string =>
  new RegExp(`^model ${name} \\{([\\s\\S]*?)^\\}`, 'm').exec(schema)?.[1] ?? '';

beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});

describe('G2.5 TOKEN_BOUND GET /onboarding/invitation/:token (legacy plaintext lookup)', () => {
  it('answers the registered disabled refusal and the controller holds no data dependency', () => {
    expect(
      Reflect.getMetadata('design:paramtypes', OnboardingInvitationsController),
    ).toBeUndefined();
    let refusal: unknown;
    try {
      new OnboardingInvitationsController().getInvitationByToken(
        't'.repeat(64),
      );
    } catch (error) {
      refusal = error;
    }
    expect(refusal).toBeInstanceOf(DomainException);
    expect((refusal as DomainException).code).toBe(
      ErrorCode.RELEASE_OPERATION_DISABLED,
    );
  });
});

describe('G2.5 TOKEN_BOUND POST /onboarding/invitation/preview', () => {
  const TOKEN = 'a'.repeat(64);
  const INVITE = {
    id: 'inv-1',
    tenant_id: 'tenant-of-invite',
    organization_id: 'org-of-invite',
    role: 'teacher',
    email: 'invitee@example.org',
    expires_at: new Date('2099-01-01T00:00:00Z'),
  };

  it('a forged token reads only the digest lookup, writes nothing and answers the generic body', async () => {
    const { prisma, calls, writes } = recordingPrisma();
    const out = await new InvitationPreviewBodyController(
      new InvitationPreviewBodyService(prisma),
    ).preview({ token: TOKEN });
    expect(out).toEqual({ valid: false, code: expect.any(String) });
    expect(calls.map((c) => `${c.model}.${c.op}`)).toEqual([
      'user_invitations_v2.findFirst',
    ]);
    expect(calls[0].where).toMatchObject({
      invitation_token: hashInvitationToken(TOKEN),
      status: 'pending',
    });
    expect(JSON.stringify(calls)).not.toContain(TOKEN);
    expect(writes()).toEqual([]);
  });

  it('a valid token reads only its own invitation and that invitation tenant school, and writes nothing', async () => {
    const { prisma, calls, writes } = recordingPrisma({
      'user_invitations_v2.findFirst': INVITE,
      'organizations.findFirst': { name: 'School A1' },
    });
    const out = await new InvitationPreviewBodyService(prisma).preview(TOKEN);
    expect(out).toMatchObject({ valid: true, school_name: 'School A1' });
    expect(JSON.stringify(out)).not.toContain(INVITE.email);
    expect(calls.map((c) => `${c.model}.${c.op}`)).toEqual([
      'user_invitations_v2.findFirst',
      'organizations.findFirst',
    ]);
    expect(calls[1].where).toEqual({
      id: INVITE.organization_id,
      tenant_id: INVITE.tenant_id,
    });
    expect(writes()).toEqual([]);
  });
});

describe('G2.5 TOKEN_BOUND signup intents (pre-tenant)', () => {
  const PENDING = {
    id: 'intent-1',
    email: 'owner@example.org',
    full_name: 'Owner',
    choice: 'school',
    token: 'resume-token-1',
    status: 'pending',
    expires_at: null,
    created_at: new Date('2026-11-01T00:00:00Z'),
    updated_at: new Date('2026-11-01T00:00:00Z'),
  };

  function service(answers: Record<string, unknown>) {
    const rec = recordingPrisma(answers);
    const sent: unknown[] = [];
    const email = {
      sendEmail: (...args: unknown[]) => {
        sent.push(args);
        return Promise.resolve();
      },
    } as Pick<EmailService, 'sendEmail'>;
    const config = { get: () => 'https://portal.example.org' } as Pick<
      ConfigService,
      'get'
    >;
    const redirects = {
      assertRedirectAllowed: (url: string) => Promise.resolve(url),
    } as Pick<RedirectAllowlistService, 'assertRedirectAllowed'>;
    const svc = new SignupIntentsService(
      rec.prisma,
      config as ConfigService,
      email as EmailService,
      redirects as RedirectAllowlistService,
    );
    return { ...rec, sent, svc };
  }

  it('signup_intents is a tenant-less model (no tenant or school column)', () => {
    expect(modelBody('signup_intents')).not.toBe('');
    expect(modelBody('signup_intents')).not.toMatch(
      /\btenant_id\b|\bschool_id\b|\borganization_id\b/,
    );
  });

  it('GET /auth/signup-intents/:token with an unknown token answers 404 after one lookup and writes nothing', async () => {
    const { svc, calls, writes } = service({});
    await expect(
      new SignupIntentsController(svc).findByToken('forged'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(calls.map((c) => `${c.model}.${c.op}`)).toEqual([
      'signup_intents.findFirst',
    ]);
    expect(calls[0].where).toMatchObject({
      token: 'forged',
      status: 'pending',
    });
    expect(writes()).toEqual([]);
  });

  it('GET /auth/signup-intents/:token with a valid token returns only that intent and writes nothing', async () => {
    const { svc, calls, writes } = service({
      'signup_intents.findFirst': PENDING,
    });
    await expect(svc.findByToken(PENDING.token)).resolves.toMatchObject({
      id: PENDING.id,
    });
    expect(calls.map((c) => c.model)).toEqual(['signup_intents']);
    expect(writes()).toEqual([]);
  });

  it('POST /auth/signup-intents/send-resume for an unknown email answers success, writes nothing, sends nothing', async () => {
    const { svc, calls, writes, sent } = service({});
    await expect(
      new SignupIntentsController(svc).sendResume({
        email: 'Nobody@Example.org',
      }),
    ).resolves.toEqual({ success: true });
    expect(calls.map((c) => `${c.model}.${c.op}`)).toEqual([
      'signup_intents.findFirst',
    ]);
    expect(writes()).toEqual([]);
    expect(sent).toEqual([]);
  });

  it('POST /auth/signup-intents/send-resume for a pending intent stamps only that row and mails only its owner', async () => {
    const { svc, calls, writes, sent } = service({
      'signup_intents.findFirst': PENDING,
      'signup_intents.updateMany': { count: 1 },
    });
    await expect(svc.sendResume(PENDING.email)).resolves.toEqual({
      success: true,
    });
    expect(new Set(calls.map((c) => c.model))).toEqual(
      new Set(['signup_intents']),
    );
    const w = writes();
    expect(w).toHaveLength(1);
    expect(w[0]).toMatchObject({
      model: 'signup_intents',
      op: 'updateMany',
      where: { id: PENDING.id, status: 'pending' },
    });
    expect(Object.keys(w[0].data ?? {})).toEqual(['updated_at']);
    expect(sent).toHaveLength(1);
    expect(sent[0]).toEqual([
      expect.objectContaining({ to: PENDING.email }),
      expect.objectContaining({ purpose: 'SIGNUP_RESUME_LINK' }),
    ]);
  });
});

describe('G2.5 TOKEN_BOUND GET /tertiary/certificates/:hash/verification', () => {
  const HASH = 'f'.repeat(64);
  const QUERY = {
    tenant_id: '11111111-1111-4111-8111-111111111111',
    organization_id: 'a1a1a1a1-0000-4000-8000-00000000a001',
  };
  const signer = {
    assess: () => Promise.resolve('active'),
  } as Pick<TertiaryIssuerSigner, 'assess'>;
  const make = (answers: Record<string, unknown>) => {
    const rec = recordingPrisma(answers);
    const controller = new TertiaryCertificateVerificationController(
      new TertiaryCertificateVerificationService(
        rec.prisma,
        signer as TertiaryIssuerSigner,
      ),
    );
    return { ...rec, controller };
  };

  it('a non-address hash reads nothing and answers not_found', async () => {
    const { controller, calls } = make({});
    await expect(
      controller.verify('not-a-hash', QUERY as never),
    ).resolves.toMatchObject({ result: 'not_found' });
    expect(calls).toEqual([]);
  });

  it('an unknown address reads one scoped row and writes nothing', async () => {
    const { controller, calls, writes } = make({});
    await expect(controller.verify(HASH, QUERY as never)).resolves.toEqual({
      result: 'not_found',
      issuer_ref: null,
      award_date: null,
      award_version: null,
    });
    expect(calls.map((c) => `${c.model}.${c.op}`)).toEqual([
      'tertiary_certificates.findFirst',
    ]);
    expect(calls[0].where).toEqual({ ...QUERY, content_sha256: HASH });
    expect(writes()).toEqual([]);
  });

  it('a known certificate is assessed through reads only, each carrying the certificate scope', async () => {
    const { controller, calls, writes } = make({
      'tertiary_certificates.findFirst': {
        id: 'cert-1',
        award_id: 'award-1',
        award_version_no: 1,
        content_json: JSON.stringify({ awarded_on: '2026-06-30' }),
        content_sha256: HASH,
        signature: 'sig',
        issuer_ref: 'issuer-1',
      },
      'tertiary_awards.findFirst': {
        version_no: 1,
        awarded_on: new Date('2026-06-30T00:00:00Z'),
      },
    });
    const out = await controller.verify(HASH, QUERY as never);
    expect(Object.keys(out).sort()).toEqual([
      'award_date',
      'award_version',
      'issuer_ref',
      'result',
    ]);
    expect(calls.length).toBeGreaterThan(1);
    for (const c of calls) {
      expect(c.model).toMatch(/^tertiary_/);
      expect(c.where).toMatchObject(QUERY);
    }
    expect(writes()).toEqual([]);
  });
});
