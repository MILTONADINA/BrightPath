import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import { prismaStub } from '../grades/prisma-stub.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  CONTROL_PLANE_AUTHORITY,
  NAMED_APPROVER,
} from './locale-policy-authority.ports';
import { PlatformOperatorVariantAuthority } from './locale-policy-control-authority.service';
import { liftHold } from './locale-policy-legal-hold.helper';
import { mapLifecycleRace } from './locale-policy-lifecycle.helper';
import { LocalePolicyLifecycleModule } from './locale-policy-lifecycle.module';
import {
  readJurisdictionDraft,
  readJurisdictionPublication,
} from './locale-policy-jurisdiction-lifecycle.helper';
import { memoryDb } from './locale-policy-memory-db.spec-helper';
import {
  publishVariantDraft,
  readVariantDraft,
  readVariantPublication,
} from './locale-policy-variant-lifecycle.helper';

// [AC1], one writer per record table: INV-STRUCT-013 (Semgrep) and
// locale-policy-lifecycle.repo-contract.test.ts (real writes).
describe('feature 24 record lifecycles: wiring and lost races', () => {
  it('[AC2] the control-plane port asks the operator grant for variants only and a legal hold asks the school-named approver grant', async () => {
    const module = await Test.createTestingModule({
      imports: [LocalePolicyLifecycleModule],
    })
      .overrideProvider(PrismaService)
      .useValue({})
      .compile();
    const control = module.get<PlatformOperatorVariantAuthority>(
      CONTROL_PLANE_AUTHORITY,
    );
    expect(control).toBeInstanceOf(PlatformOperatorVariantAuthority);
    await expect(
      control.mayDraft('jurisdiction_profiles', randomUUID()),
    ).resolves.toBe(false);
    await expect(
      control.mayApprove('jurisdiction_profiles', randomUUID()),
    ).resolves.toBe(false);
    await expect(module.resolve(NAMED_APPROVER)).resolves.toBeInstanceOf(
      NamedApproverService,
    );
    await module.close();
  });

  it('[AC5] a concurrent writer loses with the refusal of the operation; other errors pass through', async () => {
    const unique = new Prisma.PrismaClientKnownRequestError('unique', {
      code: 'P2002',
      clientVersion: 'test',
      meta: { target: ['hold_id'] },
    });
    await expect(
      mapLifecycleRace(() => Promise.reject(unique), 'LOCALE.HOLD.NOT_ACTIVE'),
    ).rejects.toMatchObject({ code: 'LOCALE.HOLD.NOT_ACTIVE' });
    const other = new Error('connection lost');
    await expect(
      mapLifecycleRace(() => Promise.reject(other), 'LOCALE.HOLD.NOT_ACTIVE'),
    ).rejects.toBe(other);
  });

  const lift = async (released: number, after: object | null) => {
    const hold = {
      id: randomUUID(),
      created_by: 'placer',
      subject_ref: 'subject',
      released_at: null,
      expires_at: null,
    };
    const tx = {
      privacy_legal_holds: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce(hold)
          .mockResolvedValueOnce(after),
        updateMany: jest.fn().mockResolvedValue({ count: released }),
      },
      privacy_legal_hold_lifts: { create: jest.fn() },
      audit_logs: { create: jest.fn() },
    };
    return liftHold(
      await prismaStub(tx),
      { tenantId: 't', organizationId: 'o', actorId: 'lifter' },
      { isNamedApprover: () => Promise.resolve(true) },
      hold.id,
      { intent_id: 'intent-lift-0001', reason: 'r', evidence_ref: 'e' },
    );
  };

  it('[AC5] a release that another writer made first is refused', async () => {
    await expect(lift(0, null)).rejects.toMatchObject({
      code: 'LOCALE.HOLD.NOT_ACTIVE',
    });
  });

  it('[AC4] a hold that cannot be read back answers the uniform not-found', async () => {
    await expect(lift(1, null)).rejects.toMatchObject({ status: 404 });
  });

  it('[AC4] a replay read-back of another tenant or of a missing record is the uniform not-found', async () => {
    const memory = memoryDb();
    const [id, mine, other] = [randomUUID(), randomUUID(), randomUUID()];
    const row = {
      id,
      tenant_id: mine,
      effective_from: new Date(),
      created_at: new Date(),
    };
    memory.rowsOf('jurisdiction_profile_drafts').push(row);
    memory.rowsOf('jurisdiction_profile_publications').push({ ...row });
    const tx = await prismaStub(memory.db);
    await expect(readJurisdictionDraft(tx, id, mine)).resolves.toMatchObject({
      id,
    });
    await expect(
      readJurisdictionPublication(tx, id, mine),
    ).resolves.toMatchObject({ id });
    const missing = { status: 404 };
    await expect(readJurisdictionDraft(tx, id, other)).rejects.toMatchObject(
      missing,
    );
    await expect(
      readJurisdictionPublication(tx, id, other),
    ).rejects.toMatchObject(missing);
    await expect(readVariantDraft(tx, id)).rejects.toMatchObject(missing);
    await expect(readVariantPublication(tx, id)).rejects.toMatchObject(missing);
  });

  it('[AC4] publishing an unknown draft answers the uniform not-found', async () => {
    const tx = {
      institution_schema_variant_drafts: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
    };
    await expect(
      publishVariantDraft(
        await prismaStub(tx),
        'operator',
        randomUUID(),
        'DEC',
      ),
    ).rejects.toMatchObject({ status: 404 });
  });
});
