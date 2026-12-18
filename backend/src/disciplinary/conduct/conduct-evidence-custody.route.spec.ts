import { auditFactsFake } from '../../audit/integrity/testing/audit-facts.spec-helper';
import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Request } from 'express';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { ConductEvidenceCustodyController } from './conduct-evidence-custody.controller';
import { ConductEvidenceCustodyService } from './conduct-evidence-custody.service';
import { ConductEvidenceChainService } from './conduct-evidence-chain.service';
import { ConductEvidenceDisclosureService } from './conduct-evidence-disclosure.service';
import {
  AppendCustodyDto,
  DisclosureQueryDto,
  RegisterEvidenceDto,
} from '../dto/conduct-evidence.dto';
import { PrismaService } from '../../prisma/prisma.service';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';

/**
 * FR-005 — evidence is a typed reference with an append-only custody chain;
 * witness and protected evidence need an exact purpose grant. Route-level tests
 * drive the real controller and service against an in-memory Prisma stub that
 * enforces tenant predicates, the seq and intent uniqueness keys, and the
 * append-only rule (update and delete are not available).
 */
const INCIDENT_ID = '33333333-3333-4333-8333-333333333333';
const INTENT_ID = '55555555-5555-4555-8555-555555555555';
const INTENT_APPEND_ID = '66666666-6666-4666-8666-666666666666';
const ACTOR = 'user-1';
const PRINCIPAL = 'user-2';
const ORIGINAL_DIGEST = 'a'.repeat(64);
const CORRECTED_DIGEST = 'b'.repeat(64);
const QUARANTINE_DIGEST = 'c'.repeat(64);

type Row = Record<string, unknown> & { id: string };

const matches = (
  row: Record<string, unknown>,
  where: Record<string, unknown> = {},
) =>
  Object.entries(where).every(([k, v]) =>
    v !== null && typeof v === 'object' && 'in' in v
      ? (v.in as unknown[]).includes(row[k])
      : row[k] === v,
  );

/** School-scoped discipline authority for both principals in school org-1. */
const DEFAULT_ROLES = [ACTOR, PRINCIPAL].map((user_id) => ({
  user_id,
  tenant_id: 'tenant-1',
  role: 'admin',
  organization_id: 'org-1',
}));

function table(name: string, store: Record<string, Row[]>, unique: string[][]) {
  const rows = (store[name] ??= []);
  return {
    findFirst: jest.fn(
      async ({ where }: { where?: Record<string, unknown> } = {}) =>
        rows.find((r) => matches(r, where)) ?? null,
    ),
    findMany: jest.fn(
      async ({
        where,
        orderBy,
        take,
      }: {
        where?: Record<string, unknown>;
        orderBy?: { seq?: 'asc' | 'desc' };
        take?: number;
      } = {}) => {
        let out = rows.filter((r) => matches(r, where));
        if (orderBy?.seq)
          out = [...out].sort((a, b) => (a.seq as number) - (b.seq as number));
        return take === undefined ? out : out.slice(0, take);
      },
    ),
    create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
      for (const key of unique) {
        const clash = rows.some((r) => key.every((k) => r[k] === data[k]));
        if (clash) throw new Error(`unique violation ${key.join(',')}`);
      }
      const row = { id: `${name}-${rows.length + 1}`, ...data } as Row;
      rows.push(row);
      return row;
    }),
  };
}

function prismaWith(opts: {
  grants?: Array<Record<string, unknown>>;
  seed?: { items?: Row[]; events?: Row[] };
  roles?: Array<Record<string, unknown>>;
  studentOrganization?: string;
}) {
  const store: Record<string, Row[]> = {
    conduct_evidence_items: [...(opts.seed?.items ?? [])],
    conduct_custody_events: [...(opts.seed?.events ?? [])],
  };
  const prisma = {
    behavior_incidents: {
      findFirst: jest.fn().mockResolvedValue({ student_id: 's1' }),
    },
    students: {
      findFirst: jest.fn(
        async ({ where }: { where: Record<string, unknown> }) => {
          const organizationId = opts.studentOrganization ?? 'org-1';
          return matches(
            {
              id: 's1',
              tenant_id: 'tenant-1',
              deleted_at: null,
              organization_id: organizationId,
            },
            where,
          )
            ? {
                id: 's1',
                tenant_id: 'tenant-1',
                deleted_at: null,
                organization_id: organizationId,
              }
            : null;
        },
      ),
    },
    user_roles: {
      findMany: jest.fn(async ({ where }: { where: Record<string, unknown> }) =>
        (opts.roles ?? DEFAULT_ROLES).filter(
          (r) => r.user_id === where.user_id && r.tenant_id === where.tenant_id,
        ),
      ),
    },
    conduct_evidence_items: table('conduct_evidence_items', store, [
      ['tenant_id', 'intent_id'],
    ]),
    conduct_custody_events: table('conduct_custody_events', store, [
      ['evidence_item_id', 'seq'],
      ['tenant_id', 'intent_id'],
    ]),
    conduct_purpose_grants: {
      findMany: jest.fn().mockResolvedValue(opts.grants ?? []),
    },
    ...auditFactsFake(),
    // No retention run names these items: nothing is sealed (FR-014).
    conduct_retention_runs: { findMany: jest.fn().mockResolvedValue([]) },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    $transaction: jest.fn(async (cb: (tx: unknown) => unknown) => cb(prisma)),
  };
  return prisma;
}

type Prisma = ReturnType<typeof prismaWith>;

async function build(prisma: Prisma) {
  const moduleRef = await Test.createTestingModule({
    controllers: [ConductEvidenceCustodyController],
    providers: [
      ConductEvidenceCustodyService,
      ConductEvidenceChainService,
      ConductEvidenceDisclosureService,
      { provide: PrismaService, useValue: prisma },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({ canActivate: () => true })
    .overrideGuard(RolesGuard)
    .useValue({ canActivate: () => true })
    .compile();
  return moduleRef.get(ConductEvidenceCustodyController);
}

function requestFor(tenantId: string, sub: string): Request {
  const req: Partial<Request> = { user: { tenant_id: tenantId, sub } };
  return req as Request;
}

const registerDto = (digest = ORIGINAL_DIGEST) =>
  Object.assign(new RegisterEvidenceDto(), {
    intent_id: INTENT_ID,
    reference_type: 'document',
    object_digest: digest,
  });

const appendDto = (
  kind: AppendCustodyDto['kind'],
  digest: string,
  intent = INTENT_APPEND_ID,
) =>
  Object.assign(new AppendCustodyDto(), {
    intent_id: intent,
    kind,
    object_digest: digest,
  });

const grant = (partition: string, expiresAt: string | null = null) => ({
  partition,
  principal_id: PRINCIPAL,
  tenant_id: 'tenant-1',
  organization_id: 'org-1',
  expires_at: expiresAt === null ? null : new Date(expiresAt),
});

/** Register an item through the real route and return its id. */
async function registeredItem(prisma: Prisma) {
  const controller = await build(prisma);
  const created = await controller.register(
    INCIDENT_ID,
    registerDto(),
    requestFor('tenant-1', ACTOR),
  );
  return { controller, id: created.id };
}

describe('FR-005 evidence custody (route level)', () => {
  it('FR-005 registers the item and its ingested custody event in one transaction, with an audit row', async () => {
    const prisma = prismaWith({});
    const { id } = await registeredItem(prisma);

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(prisma.conduct_evidence_items.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenant_id: 'tenant-1',
          organization_id: 'org-1',
          behavior_incident_id: INCIDENT_ID,
          object_digest: ORIGINAL_DIGEST,
          created_by: ACTOR,
        }),
      }),
    );
    expect(prisma.conduct_custody_events.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          evidence_item_id: id,
          seq: 1,
          kind: 'ingested',
          object_digest: ORIGINAL_DIGEST,
          custodian_id: ACTOR,
        }),
      }),
    );
    expect(prisma.audit_logs.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: 'conduct.evidence.registered',
          resource_id: id,
        }),
      }),
    );
  });

  it('FR-005 replays the same intent to one item, and refuses the intent reused for another body', async () => {
    const prisma = prismaWith({});
    const { controller, id } = await registeredItem(prisma);

    const replay = await controller.register(
      INCIDENT_ID,
      registerDto(),
      requestFor('tenant-1', ACTOR),
    );
    expect(replay).toMatchObject({ id, replayed: true });
    expect(prisma.conduct_evidence_items.create).toHaveBeenCalledTimes(1);

    await expect(
      controller.register(
        INCIDENT_ID,
        registerDto(CORRECTED_DIGEST),
        requestFor('tenant-1', ACTOR),
      ),
    ).rejects.toThrow(ConflictException);
  });

  it('FR-005 keeps the lawful original when a correction is appended; the chain still verifies', async () => {
    const prisma = prismaWith({});
    const { controller, id } = await registeredItem(prisma);

    await controller.appendCustody(
      id,
      appendDto('quarantined', QUARANTINE_DIGEST),
      requestFor('tenant-1', ACTOR),
    );
    await controller.appendCustody(
      id,
      appendDto(
        'correction_appended',
        CORRECTED_DIGEST,
        '77777777-7777-4777-8777-777777777777',
      ),
      requestFor('tenant-1', ACTOR),
    );

    const read = await controller.custody(id, requestFor('tenant-1', ACTOR));
    expect(read.chain_ok).toBe(true);
    expect(read.broken_at).toBeNull();
    expect(read.events.map((e) => [e.seq, e.kind])).toEqual([
      [1, 'ingested'],
      [2, 'quarantined'],
      [3, 'correction_appended'],
    ]);
    // The original event is untouched: it still carries the ingested digest.
    expect(read.events[0].object_digest).toBe(ORIGINAL_DIGEST);
    expect(prisma.conduct_custody_events.create).toHaveBeenCalledTimes(3);
  });

  it('FR-005 refuses to append to a chain whose link was edited, writes nothing, and reports the break', async () => {
    const prisma = prismaWith({});
    const { controller, id } = await registeredItem(prisma);
    // Tamper with the stored ingested event's digest after the fact.
    const [stored] = await prisma.conduct_custody_events.findMany({
      where: { tenant_id: 'tenant-1', evidence_item_id: id },
    });
    stored.object_digest = CORRECTED_DIGEST;

    await expect(
      controller.appendCustody(
        id,
        appendDto('quarantined', QUARANTINE_DIGEST),
        requestFor('tenant-1', ACTOR),
      ),
    ).rejects.toThrow(UnprocessableEntityException);
    expect(prisma.conduct_custody_events.create).toHaveBeenCalledTimes(1);

    const read = await controller.custody(id, requestFor('tenant-1', ACTOR));
    expect(read.chain_ok).toBe(false);
    expect(read.broken_at).toBe(1);
  });

  it('FR-005 denies protected disclosure without the exact protected_evidence grant, even with a school role', async () => {
    const withWitnessOnly = prismaWith({ grants: [grant('witness')] });
    const { controller, id } = await registeredItem(withWitnessOnly);
    await expect(
      controller.disclose(
        id,
        Object.assign(new DisclosureQueryDto(), { digest: ORIGINAL_DIGEST }),
        requestFor('tenant-1', PRINCIPAL),
      ),
    ).rejects.toThrow(ForbiddenException);
    expect(withWitnessOnly.audit_logs.create).not.toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ action: 'conduct.evidence.disclosed' }),
      }),
    );
  });

  it('FR-005 discloses at the current digest only with an unexpired protected_evidence grant', async () => {
    const future = new Date(Date.now() + 86_400_000).toISOString();
    const prisma = prismaWith({
      grants: [grant('protected_evidence', future)],
    });
    const { controller, id } = await registeredItem(prisma);

    await expect(
      controller.disclose(
        id,
        Object.assign(new DisclosureQueryDto(), { digest: ORIGINAL_DIGEST }),
        requestFor('tenant-1', PRINCIPAL),
      ),
    ).resolves.toEqual({ evidence_id: id, object_digest: ORIGINAL_DIGEST });
    expect(prisma.audit_logs.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ action: 'conduct.evidence.disclosed' }),
      }),
    );
  });

  it('FR-005 denies disclosure of an expired grant and of a quarantined object', async () => {
    const past = new Date(Date.now() - 86_400_000).toISOString();
    const expired = prismaWith({ grants: [grant('protected_evidence', past)] });
    const expiredRead = await registeredItem(expired);
    await expect(
      expiredRead.controller.disclose(
        expiredRead.id,
        Object.assign(new DisclosureQueryDto(), { digest: ORIGINAL_DIGEST }),
        requestFor('tenant-1', PRINCIPAL),
      ),
    ).rejects.toThrow(ForbiddenException);

    const future = new Date(Date.now() + 86_400_000).toISOString();
    const quarantined = prismaWith({
      grants: [grant('protected_evidence', future)],
    });
    const { controller, id } = await registeredItem(quarantined);
    await controller.appendCustody(
      id,
      appendDto('quarantined', QUARANTINE_DIGEST),
      requestFor('tenant-1', ACTOR),
    );
    await expect(
      controller.disclose(
        id,
        Object.assign(new DisclosureQueryDto(), { digest: QUARANTINE_DIGEST }),
        requestFor('tenant-1', PRINCIPAL),
      ),
    ).rejects.toThrow(UnprocessableEntityException);
  });

  it('FR-005 refuses a presented digest that is not the custody digest, and a foreign-tenant item', async () => {
    const future = new Date(Date.now() + 86_400_000).toISOString();
    const prisma = prismaWith({
      grants: [grant('protected_evidence', future)],
      roles: [
        ...DEFAULT_ROLES,
        {
          user_id: ACTOR,
          tenant_id: 'tenant-2',
          role: 'admin',
          organization_id: 'org-2',
        },
      ],
    });
    const { controller, id } = await registeredItem(prisma);
    await expect(
      controller.disclose(
        id,
        Object.assign(new DisclosureQueryDto(), { digest: CORRECTED_DIGEST }),
        requestFor('tenant-1', PRINCIPAL),
      ),
    ).rejects.toThrow(UnprocessableEntityException);

    await expect(
      controller.custody(id, requestFor('tenant-2', ACTOR)),
    ).rejects.toThrow(NotFoundException);
    await expect(
      controller.custody(id, requestFor('tenant-2', ACTOR)),
    ).rejects.toThrow('Evidence not found');
  });

  it('FR-005 validates the DTOs: a digest that is not SHA-256 hex and an unknown custody kind are refused', async () => {
    const badDigest = plainToInstance(RegisterEvidenceDto, {
      intent_id: INTENT_ID,
      reference_type: 'document',
      object_digest: 'not-a-digest',
    });
    expect((await validate(badDigest)).length).toBeGreaterThan(0);

    const badKind = plainToInstance(AppendCustodyDto, {
      intent_id: INTENT_APPEND_ID,
      kind: 'ingested',
      object_digest: ORIGINAL_DIGEST,
    });
    expect((await validate(badKind)).length).toBeGreaterThan(0);
  });

  it('FR-005 answers one identical 404 to a caller with no authority for the evidence school, on read, append and disclosure', async () => {
    const future = new Date(Date.now() + 86_400_000).toISOString();
    const otherSchool = {
      user_id: 'user-3',
      tenant_id: 'tenant-1',
      role: 'admin',
      organization_id: 'org-2',
    };
    const prisma = prismaWith({
      grants: [
        { ...grant('protected_evidence', future), principal_id: 'user-3' },
      ],
      roles: [...DEFAULT_ROLES, otherSchool],
    });
    const { controller, id } = await registeredItem(prisma);
    const outsider = requestFor('tenant-1', 'user-3');
    const unknownId = '99999999-9999-4999-8999-999999999999';

    const probes = [
      () => controller.custody(id, outsider),
      () => controller.custody(unknownId, outsider),
      () =>
        controller.appendCustody(
          id,
          appendDto('quarantined', QUARANTINE_DIGEST),
          outsider,
        ),
      () =>
        controller.disclose(
          id,
          Object.assign(new DisclosureQueryDto(), { digest: ORIGINAL_DIGEST }),
          outsider,
        ),
    ];
    for (const probe of probes) {
      await expect(probe()).rejects.toThrow(NotFoundException);
      await expect(probe()).rejects.toThrow('Evidence not found');
    }
    // No custody write and no disclosure audit leaked through the foreign school.
    expect(prisma.conduct_custody_events.create).toHaveBeenCalledTimes(1);
    expect(prisma.audit_logs.create).not.toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ action: 'conduct.evidence.disclosed' }),
      }),
    );
  });

  it('FR-005 refuses a caller who holds no discipline authority at all before any evidence is looked up (403)', async () => {
    const prisma = prismaWith({
      roles: [
        ...DEFAULT_ROLES,
        {
          user_id: 'user-4',
          tenant_id: 'tenant-1',
          role: 'student',
          organization_id: 'org-1',
        },
      ],
    });
    const { controller, id } = await registeredItem(prisma);
    const findsBefore =
      prisma.conduct_evidence_items.findFirst.mock.calls.length;
    await expect(
      controller.custody(id, requestFor('tenant-1', 'user-4')),
    ).rejects.toThrow(ForbiddenException);
    expect(prisma.conduct_evidence_items.findFirst.mock.calls.length).toBe(
      findsBefore,
    );
  });

  it('FR-005 refuses to register evidence for a learner in a school the caller holds no authority for (404)', async () => {
    const prisma = prismaWith({ studentOrganization: 'org-2' });
    const controller = await build(prisma);
    await expect(
      controller.register(
        INCIDENT_ID,
        registerDto(),
        requestFor('tenant-1', ACTOR),
      ),
    ).rejects.toThrow('Incident not found');
    expect(prisma.conduct_evidence_items.create).not.toHaveBeenCalled();
  });

  it('FR-005 names the purpose capability a refused disclosure lacks, and OWNER-GRANT-001 keeps it deny-by-default', async () => {
    const prisma = prismaWith({});
    const { controller, id } = await registeredItem(prisma);
    await expect(
      controller.disclose(
        id,
        Object.assign(new DisclosureQueryDto(), { digest: ORIGINAL_DIGEST }),
        requestFor('tenant-1', PRINCIPAL),
      ),
    ).rejects.toMatchObject({
      response: {
        code: 'PURPOSE_NOT_GRANTED',
        capability: 'conduct_purpose_protected_evidence',
      },
    });
  });
});
