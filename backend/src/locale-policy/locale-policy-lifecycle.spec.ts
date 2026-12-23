import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import { prismaStub } from '../grades/prisma-stub.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  CONTROL_PLANE_AUTHORITY,
  NAMED_APPROVER,
  NoControlPlaneAuthority,
} from './locale-policy-authority.ports';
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

/** Production sources of the backend that write one of the three tables. */
function writersOf(table: string): string[] {
  const root = join(__dirname, '..');
  const write = new RegExp(
    `\\.${table}\\s*\\.(create|createMany|upsert|update|updateMany|delete|deleteMany)\\(`,
  );
  return readdirSync(root, { recursive: true, encoding: 'utf8' })
    .filter(
      (file) =>
        file.endsWith('.ts') && !/\.(spec|test|spec-helper)\.ts$/.test(file),
    )
    .filter((file) => write.test(readFileSync(join(root, file), 'utf8')))
    .sort();
}

describe('feature 24 record lifecycles: wiring and lost races', () => {
  it.each([
    [
      'institution_schema_variants',
      'locale-policy/locale-policy-variant-lifecycle.helper.ts',
    ],
    [
      'jurisdiction_profiles',
      'locale-policy/locale-policy-jurisdiction-lifecycle.helper.ts',
    ],
    ['privacy_legal_holds', 'locale-policy/locale-policy-legal-hold.helper.ts'],
  ])(
    '[AC1] the only production writer of %s is its lifecycle',
    (table, file) => {
      expect(writersOf(table)).toEqual([file]);
    },
  );

  it('[AC2] the control-plane port keeps its refusing default and a legal hold asks the school-named approver grant', async () => {
    const module = await Test.createTestingModule({
      imports: [LocalePolicyLifecycleModule],
    })
      .overrideProvider(PrismaService)
      .useValue({})
      .compile();
    expect(module.get(CONTROL_PLANE_AUTHORITY)).toBeInstanceOf(
      NoControlPlaneAuthority,
    );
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
