import {
  assertIssuanceTransition,
  canRetryFrozenGeneration,
  canTransitionIssuance,
  ISSUANCE_STALE_SECONDS,
  ISSUANCE_STATES,
  isIssuanceStuck,
} from './issued-document.types';
import {
  toIssuedDocumentView,
  transitionDocument,
} from './issued-document-record.helper';
import {
  ACTOR,
  fakePrisma,
  scope,
  SCHOOL,
  TENANT,
} from './file-lifecycle.spec-helper';
import type { PrismaService } from '../prisma/prisma.service';

const ago = (seconds: number) => new Date(Date.now() - seconds * 1000);

describe('FR-010 generation, verification and issuance are distinct observable states with age', () => {
  it('BP-BLUEPRINT-0405-001 FR-010 names the seven states and reaches ISSUED only through VERIFIED', () => {
    expect(ISSUANCE_STATES).toEqual([
      'REQUESTED',
      'SOURCE_FROZEN',
      'GENERATING',
      'VERIFIED',
      'ISSUED',
      'CONFLICT',
      'FAILED',
    ]);
    for (const from of ISSUANCE_STATES) {
      expect(canTransitionIssuance(from, 'ISSUED')).toBe(from === 'VERIFIED');
    }
    expect(() => assertIssuanceTransition('GENERATING', 'ISSUED')).toThrow(
      expect.objectContaining({ code: 'DOCUMENT.STATE.INVALID' }),
    );
    expect(() => assertIssuanceTransition('USABLE', 'ISSUED')).toThrow();
  });

  it('BP-BLUEPRINT-0405-001 FR-010 ISSUED and CONFLICT are terminal; corrections are new rows', () => {
    expect(Array.from(ISSUANCE_STATES).length).toBeGreaterThan(0);
    for (const to of ISSUANCE_STATES) {
      expect(canTransitionIssuance('ISSUED', to)).toBe(false);
      expect(canTransitionIssuance('CONFLICT', to)).toBe(false);
    }
  });

  it('BP-BLUEPRINT-0405-001 FR-010 an interrupted generation shows a rising age and only the same frozen generation is retryable', () => {
    const fresh = {
      state: 'GENERATING',
      source_digest: 'd',
      state_changed_at: ago(10),
    };
    const stuck = {
      ...fresh,
      state_changed_at: ago(ISSUANCE_STALE_SECONDS + 1),
    };
    expect(isIssuanceStuck(fresh.state, fresh.state_changed_at)).toBe(false);
    expect(isIssuanceStuck(stuck.state, stuck.state_changed_at)).toBe(true);
    expect(canRetryFrozenGeneration(fresh)).toBe(false);
    expect(canRetryFrozenGeneration(stuck)).toBe(true);
    expect(canRetryFrozenGeneration({ ...stuck, source_digest: null })).toBe(
      false,
    );
    expect(canRetryFrozenGeneration({ ...fresh, state: 'FAILED' })).toBe(true);
    expect(canRetryFrozenGeneration({ ...fresh, state: 'ISSUED' })).toBe(false);
  });

  it('BP-BLUEPRINT-0405-001 FR-010 a transition is compare-and-set and writes its audit event in the same transaction', async () => {
    const prisma = fakePrisma();
    const row = await prisma.issued_documents.create({
      data: {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        purpose: 'report_card',
        state: 'REQUESTED',
        state_changed_at: ago(5),
      },
    });
    const p = prisma as unknown as PrismaService;
    // A caller's read snapshot, detached from the stored row the fake mutates.
    const snapshot = { ...row };
    expect(
      await transitionDocument(
        p,
        scope(),
        snapshot as never,
        'SOURCE_FROZEN',
        'document.source_frozen',
      ),
    ).toBe(true);
    // The same stale snapshot cannot apply twice.
    expect(
      await transitionDocument(
        p,
        scope(),
        snapshot as never,
        'SOURCE_FROZEN',
        'document.source_frozen',
      ),
    ).toBe(false);
    expect(prisma.audit_logs.rows).toEqual([
      expect.objectContaining({
        tenant_id: TENANT,
        user_id: ACTOR,
        action: 'document.source_frozen',
      }),
    ]);
  });

  it('BP-BLUEPRINT-0405-001 FR-010 the view exposes state, age and the stuck signal, no bytes or digests', () => {
    const view = toIssuedDocumentView({
      id: 'd1',
      purpose: 'report_card',
      state: 'GENERATING',
      state_changed_at: ago(ISSUANCE_STALE_SECONDS + 60),
      supersedes_id: null,
      issued_at: null,
      artifact_digest: 'secret',
      source_digest: 'secret',
    } as never);
    expect(view).toMatchObject({ state: 'GENERATING', stuck: true });
    expect(view.ageSeconds).toBeGreaterThan(ISSUANCE_STALE_SECONDS);
    expect(JSON.stringify(view)).not.toContain('secret');
  });
});
