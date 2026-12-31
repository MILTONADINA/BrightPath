import { Test } from '@nestjs/testing';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { digestInvitationContact } from '../../identity/identity-invitation-token.helper';
import { INVITATION_REFUSAL_FLOOR_MS } from '../../identity/identity-invitation-accept.helper';
import {
  expectPrivateAnswer,
  freezeEnvelopeTime,
  uniformApp,
  uniformPost,
} from '../security-uniform-http.spec-helper';
import { ORIGIN } from '../adr007-preprincipal-503.spec-helper';
import { CeremonyLinkStore } from './ceremony-link.store';
import {
  IDENTITY_OPAQUE_MESSAGE,
  LINK_INVALID_MESSAGE,
} from './ceremony-catalogue';
import { InvitationSetupCeremony } from './invitation-setup.helper';
import { RecoveryCeremony } from './recovery-ceremony.helper';
import { invitationSetupAdmission } from './first-school-invitation-setup.helper';

const NOW = Date.parse('2026-12-08T00:00:00Z');
const USER = '20000000-0000-4000-8000-000000000001';
const LINK = '30000000-0000-4000-8000-000000000001';
const INTENT = '40000000-0000-4000-8000-000000000001';
const EMAIL = 'teacher@example.test';
const PASSWORD = 'Correct-Horse-9x';
const FLOOR = 400;
const invalidClasses = [
  'unknown',
  'wrong-purpose',
  'wrong-origin',
  'revoked',
  'expired',
  'used',
  'exhausted',
] as const;
type InvalidClass = (typeof invalidClasses)[number];

function linkRow(kind: InvalidClass | 'live', purpose: 'RECOVERY' | 'SETUP') {
  return kind === 'unknown'
    ? null
    : {
        id: LINK,
        user_id: USER,
        purpose:
          kind === 'wrong-purpose'
            ? purpose === 'RECOVERY'
              ? 'SETUP'
              : 'RECOVERY'
            : purpose,
        origin: kind === 'wrong-origin' ? 'https://other.example' : ORIGIN,
        invalidated_at: kind === 'revoked' ? new Date(NOW - 1) : null,
        consumed_at: kind === 'used' ? new Date(NOW - 1) : null,
        completed_intent_id: null,
        created_at: new Date(NOW - 1000),
        expires_at: new Date(kind === 'expired' ? NOW : NOW + 60_000),
        claim_attempts: kind === 'exhausted' ? 3 : 0,
        claim_intent_id: null,
      };
}

async function recovery(
  kind: InvalidClass | 'live' = 'live',
  purpose: 'RECOVERY' | 'SETUP' = 'RECOVERY',
) {
  let clock = 0;
  const rows = {
    findMany: jest.fn(async () => []),
    findUnique: jest.fn(async () => {
      clock += 5;
      return linkRow(kind, purpose);
    }),
    updateMany: jest.fn(async () => {
      clock += 35;
      return { count: kind === 'exhausted' ? 0 : 1 };
    }),
  };
  const query = jest.fn(async (_sql: Prisma.Sql) => {
    clock += 5;
    return [{ id: USER }];
  });
  const mod = await Test.createTestingModule({
    providers: [
      {
        provide: PrismaService,
        useValue: {
          bff_ceremony_links: rows,
          $queryRaw: query,
          $transaction: async (
            work: (tx: {
              bff_ceremony_links: typeof rows;
              $executeRaw: () => Promise<number>;
            }) => Promise<unknown>,
          ) => work({ bff_ceremony_links: rows, $executeRaw: async () => 0 }),
        },
      },
    ],
  }).compile();
  const provider = {
    setPassword: jest.fn().mockResolvedValue(undefined),
    verifyPassword: jest.fn(),
    deliverLink: jest.fn().mockResolvedValue(undefined),
    createEmailPasswordSubject: jest.fn(),
    enrollTotp: jest.fn(),
    verifyTotp: jest.fn(),
    removeFactor: jest.fn(),
  };
  const links = new CeremonyLinkStore(mod.get(PrismaService), {
    recoveryLinkMs: 1_800_000,
    setupLinkMs: 259_200_000,
    issueLimit: 3,
    issueWindowMs: 3_600_000,
    claimAttempts: 3,
    verifyLimit: 3,
    verifyWindowMs: 900_000,
  });
  const signals = { emit: jest.fn() };
  const revokeAll = jest.fn().mockResolvedValue(1);
  const revokeBearerSessions = jest.fn().mockResolvedValue(undefined);
  const deps = {
    db: mod.get(PrismaService),
    links,
    provider,
    signals,
    origin: ORIGIN,
    sessions: { revokeAll },
    revokeBearerSessions,
    revokeProviderSessions: jest.fn().mockResolvedValue(undefined),
    reconcileProviderSessions: jest.fn().mockResolvedValue(undefined),
    now: () => NOW,
    timing: {
      refusalFloorMs: FLOOR,
      monotonicNow: () => clock,
      sleep: async (ms: number) => {
        clock += ms;
      },
    },
  };
  return {
    ceremony: new RecoveryCeremony(deps),
    links,
    query,
    rows,
    provider,
    signals,
    revokeAll,
    revokeBearerSessions,
    elapsed: () => clock,
  };
}

const completeBody = {
  token: 'A'.repeat(43),
  new_password: PASSWORD,
  intent_id: INTENT,
};

/** These invitation cases run where acceptance is admitted (BM-193). */
const ADMITS_ACCEPTANCE = {
  admitted: new Set(['BP-INVITATION-ACCEPT-001'] as const),
  cellOverrides: {
    'BP-INVITATION-ACCEPT-001': { '005': 'APPLIES' as const },
  },
};

describe('Security-uniform recovery/invitation HTTP opacity (INV-SEC-020 INV-SEC-082)', () => {
  const savedKey = process.env.ENCRYPTION_KEY;
  beforeEach(() => {
    process.env.ENCRYPTION_KEY = 'synthetic-opacity-proof-key';
  });
  afterEach(() => {
    if (savedKey === undefined) delete process.env.ENCRYPTION_KEY;
    else process.env.ENCRYPTION_KEY = savedKey;
    jest.restoreAllMocks();
  });

  it('recovery start returns identical HTTP bytes without waiting for known-account issuance or delivery', async () => {
    freezeEnvelopeTime();
    const bytes: string[] = [];
    for (const state of ['unknown', 'known', 'locked', 'ambiguous']) {
      const found = state === 'known';
      const h = await recovery();
      h.query.mockImplementationOnce(async (sql: Prisma.Sql) => {
        expect(sql.sql).toContain(
          'banned_until IS NULL OR banned_until <= now()',
        );
        return state === 'ambiguous'
          ? [{ id: USER }, { id: LINK }]
          : found
            ? [{ id: USER }]
            : [];
      });
      let release: (value: { token: string; linkId: string }) => void = () => {
        throw new Error('issuance not started');
      };
      const pending = new Promise<{ token: string; linkId: string }>(
        (resolve) => {
          release = resolve;
        },
      );
      const issue = jest.spyOn(h.links, 'issue').mockReturnValue(pending);
      const app = await uniformApp({ recovery: h.ceremony });
      try {
        const response = await uniformPost(app, 'recovery/start', {
          email: EMAIL,
        }).timeout(1500);
        expect(response.status).toBe(202);
        expectPrivateAnswer(response);
        expect(response.body).toEqual({ message: IDENTITY_OPAQUE_MESSAGE });
        expect(issue).toHaveBeenCalledTimes(found ? 1 : 0);
        expect(h.provider.deliverLink).not.toHaveBeenCalled();
        bytes.push(response.text);
      } finally {
        release({ token: 'A'.repeat(43), linkId: LINK });
        await Promise.resolve();
        await app.close();
      }
    }
    expect(bytes).toHaveLength(4);
    for (const body of bytes) expect(body).toBe(bytes[0]);
  });

  it.each(['RECOVERY', 'SETUP'] as const)(
    '%s invalid classes share exact HTTP bytes and the same refusal floor before any credential/session effect',
    async (purpose) => {
      freezeEnvelopeTime();
      const bytes: string[] = [];
      const elapsed: number[] = [];
      for (const kind of invalidClasses) {
        const h = await recovery(kind, purpose);
        const app = await uniformApp({ recovery: h.ceremony });
        try {
          const response = await uniformPost(
            app,
            purpose === 'RECOVERY' ? 'recovery/complete' : 'setup/complete',
            completeBody,
          );
          expect(response.status).toBe(400);
          expectPrivateAnswer(response);
          expect(response.text).toContain(LINK_INVALID_MESSAGE);
          expect(h.rows.findUnique).toHaveBeenCalledTimes(1);
          expect(h.provider.setPassword).not.toHaveBeenCalled();
          expect(h.revokeAll).not.toHaveBeenCalled();
          expect(h.revokeBearerSessions).not.toHaveBeenCalled();
          bytes.push(response.text);
          elapsed.push(h.elapsed());
        } finally {
          await app.close();
        }
      }
      expect(bytes).toHaveLength(invalidClasses.length);
      for (const body of bytes) expect(body).toBe(bytes[0]);
      expect(elapsed).toEqual(invalidClasses.map(() => FLOOR));
    },
  );

  it('a valid recovery still changes the credential and fences sessions rather than making every request fail', async () => {
    const h = await recovery();
    const app = await uniformApp({ recovery: h.ceremony });
    try {
      const response = await uniformPost(
        app,
        'recovery/complete',
        completeBody,
      );
      expect(response.status).toBe(200);
      expectPrivateAnswer(response);
      expect(h.provider.setPassword).toHaveBeenCalledWith(USER, PASSWORD);
      expect(h.revokeAll).toHaveBeenCalledTimes(2);
      expect(h.revokeBearerSessions).toHaveBeenCalledTimes(2);
      // 75 + 40: completing a link now also reads it (5) and retires the
      // account's other live links (35); see CeremonyLinkStore.retireSiblings.
      expect(h.elapsed()).toBe(115);
    } finally {
      await app.close();
    }
  });

  it('invitation unknown, wrong contact, consumed, revoked and expired failures have identical HTTP bytes and retain the floor', async () => {
    freezeEnvelopeTime();
    const bytes: string[] = [];
    for (const kind of [
      'unknown',
      'wrong-contact',
      'consumed',
      'revoked',
      'expired',
    ]) {
      const row =
        kind === 'unknown'
          ? null
          : {
              id: LINK,
              state:
                kind === 'consumed' || kind === 'revoked' ? kind : 'pending',
              expires_at: new Date(kind === 'expired' ? NOW : NOW + 60_000),
              intended_contact_digest: digestInvitationContact(EMAIL),
            };
      const findUnique = jest.fn().mockResolvedValue(row);
      const upsert = jest.fn();
      const mod = await Test.createTestingModule({
        providers: [
          {
            provide: PrismaService,
            useValue: {
              identity_invitations: { findUnique },
              profiles: { upsert },
              $queryRaw: jest.fn(),
            },
          },
        ],
      }).compile();
      const createEmailPasswordSubject = jest.fn();
      let started = -1;
      let last = -1;
      const ceremony = new InvitationSetupCeremony({
        db: mod.get(PrismaService),
        provider: { createEmailPasswordSubject },
        signals: { emit: jest.fn() },
        now: () => NOW,
        monotonicNow: () => {
          last = performance.now();
          if (started < 0) started = last;
          return last;
        },
      });
      const app = await uniformApp({
        invitationSetup: ceremony,
        admitInvitationSetup: invitationSetupAdmission(ADMITS_ACCEPTANCE),
      });
      try {
        const response = await uniformPost(app, 'setup/complete', {
          ...completeBody,
          token: 'c'.repeat(64),
          contact_email:
            kind === 'wrong-contact' ? 'other@example.test' : EMAIL,
        });
        expect(response.status).toBe(400);
        expectPrivateAnswer(response);
        expect(last - started).toBeGreaterThanOrEqual(
          INVITATION_REFUSAL_FLOOR_MS,
        );
        expect(createEmailPasswordSubject).not.toHaveBeenCalled();
        expect(upsert).not.toHaveBeenCalled();
        bytes.push(response.text);
      } finally {
        await app.close();
      }
    }
    expect(bytes).toHaveLength(5);
    for (const body of bytes) expect(body).toBe(bytes[0]);
  });
});
