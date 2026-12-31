import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';
import { ParticipationDefinitionPrismaStore } from './participation-definition-prisma.store';
import { ParticipationDefinitionLifecycleService } from './participation-definition-lifecycle.service';
import {
  ParticipationDefinitionApprover,
  ParticipationDefinitionApproverDirectory,
} from './participation-definition-approver.port';
import {
  ParticipationDefinitionInput,
  ParticipationDefinitionLifecycleStore,
  ParticipationDefinitionPublication,
} from './participation-definition-lifecycle.helper';
import { draftData } from './participation-definition-persistence.helper';

jest.mock('../audit/integrity/audit-legacy-with-fact.helper', () => ({
  writeAuditWithFact: jest.fn(),
}));

type Row = Record<string, unknown>;
type Query = { where: Row; orderBy?: { version_no: 'desc' } };

/** Unlike a canned mock, this delegate answers only what `where` selects. */
function table(rows: Row[]) {
  const matches = (row: Row, where: Row) =>
    Object.entries(where).every(([key, value]) =>
      value !== null && typeof value === 'object'
        ? row[key] !== null // the only operator used: { not: null }
        : row[key] === value,
    );
  return {
    findFirst: jest.fn(({ where, orderBy }: Query) => {
      const found = rows.filter((row) => matches(row, where));
      if (orderBy)
        found.sort((a, b) => Number(b.version_no) - Number(a.version_no));
      return Promise.resolve(found[0] ?? null);
    }),
    create: jest.fn(({ data }: { data: Row }) => {
      const row = { id: `new-${rows.length + 1}`, ...data };
      rows.push(row);
      return Promise.resolve(row);
    }),
  };
}

const home = { tenantId: 'tenant-1', organizationId: 'school-1' };
/** Each differs from `home` in exactly one scope column. */
const outsiders = [
  ['another tenant', { ...home, tenantId: 'tenant-2' }],
  ['another school', { ...home, organizationId: 'school-2' }],
] as const;

const input: ParticipationDefinitionInput = {
  intentId: 'draft-intent',
  code: 'count',
  inputs: ['materials_opened'],
  windowDays: 7,
  formulaRef: 'raw_count_sum',
  permittedUse: 'school-counts',
  effectiveFrom: new Date('2027-01-01'),
  effectiveTo: null,
  baseDefinitionId: null,
  reason: 'proposal',
  evidenceRef: 'record-1',
  evidenceProvenance: 'institution',
};
const draft = { ...input, id: 'draft-1', createdBy: 'author-1' };
const publication: ParticipationDefinitionPublication = {
  intentId: 'publish-intent',
  approvedBy: 'reviewer-1',
  approvedAt: new Date('2026-12-22'),
  reason: 'approved',
  evidenceRef: 'review-1',
  evidenceProvenance: 'school',
};
const homeLeaf = { tenant_id: 'tenant-1', organization_id: 'school-1' };
const homeDraftRow = { ...draftData(home, draft), id: draft.id };
const approvedDefinition = {
  ...homeLeaf,
  id: 'base-1',
  code: 'count',
  version_no: 4,
  approved_by: 'reviewer-1',
  effective_from: new Date('2026-01-01'),
};

async function build(
  seed: { drafts?: Row[]; definitions?: Row[]; receipts?: Row[] } = {},
) {
  const rows = {
    drafts: [...(seed.drafts ?? [])],
    definitions: [...(seed.definitions ?? [])],
    receipts: [...(seed.receipts ?? [])],
  };
  const tx = {
    $executeRaw: jest.fn(),
    participation_definition_drafts: table(rows.drafts),
    participation_indicator_definitions: table(rows.definitions),
    participation_definition_publications: table(rows.receipts),
  };
  const prisma = {
    ...tx,
    $transaction: jest.fn(
      (work: (transaction: typeof tx) => Promise<unknown>) => work(tx),
    ),
  };
  const module = await Test.createTestingModule({
    providers: [
      ParticipationDefinitionPrismaStore,
      { provide: PrismaService, useValue: prisma },
    ],
  }).compile();
  return { store: module.get(ParticipationDefinitionPrismaStore), tx, rows };
}

beforeEach(() => {
  jest.mocked(writeAuditWithFact).mockReset();
});

describe('Feature 63 FR-011/FR-016 definition ceremony scope', () => {
  describe.each(outsiders)('%s', (_name, other) => {
    const otherLeaf = {
      tenant_id: other.tenantId,
      organization_id: other.organizationId,
    };

    it('reads no draft of the home school', async () => {
      const { store } = await build({ drafts: [homeDraftRow] });
      expect(await store.findDraft(other, draft.id)).toBeNull();
    });
    it('does not replay the home draft intent and writes under its own scope', async () => {
      const { store, rows } = await build({ drafts: [homeDraftRow] });
      const { draftId } = await store.createDraft(other, draft);
      expect(draftId).not.toBe(draft.id);
      expect(rows.drafts[1]).toMatchObject(otherLeaf);
      expect(writeAuditWithFact).toHaveBeenCalledWith(expect.anything(), {
        data: expect.objectContaining({
          tenant_id: other.tenantId,
          school_id: other.organizationId,
        }),
      });
    });
    it('cannot take a home definition as its correction base', async () => {
      const { store, tx } = await build({ definitions: [approvedDefinition] });
      await expect(
        store.createDraft(other, { ...draft, baseDefinitionId: 'base-1' }),
      ).rejects.toMatchObject({
        response: { code: 'INDICATOR.DEFINITION.CONFLICT' },
      });
      expect(tx.participation_definition_drafts.create).not.toHaveBeenCalled();
      expect(writeAuditWithFact).not.toHaveBeenCalled();
    });
    it('cannot publish the home draft and writes nothing', async () => {
      const { store, tx } = await build({ drafts: [homeDraftRow] });
      await expect(
        store.publish(other, draft, publication),
      ).rejects.toMatchObject({
        response: { code: 'INDICATOR.DEFINITION.NOT_FOUND' },
      });
      expect(
        tx.participation_indicator_definitions.create,
      ).not.toHaveBeenCalled();
      expect(
        tx.participation_definition_publications.create,
      ).not.toHaveBeenCalled();
      expect(writeAuditWithFact).not.toHaveBeenCalled();
    });
  });

  // Rows of an outsider must be invisible while the home school publishes.
  describe.each(outsiders)('rows held by %s', (_name, other) => {
    const otherLeaf = {
      tenant_id: other.tenantId,
      organization_id: other.organizationId,
    };

    it('do not claim the home publication intent', async () => {
      const { store } = await build({
        drafts: [homeDraftRow],
        receipts: [
          { ...otherLeaf, id: 'theirs', intent_id: publication.intentId },
        ],
      });
      await expect(store.publish(home, draft, publication)).resolves.toEqual({
        definitionId: draft.id,
        versionNo: 1,
      });
    });
    it('do not count as the home definition', async () => {
      const { store } = await build({
        drafts: [homeDraftRow],
        definitions: [
          { ...approvedDefinition, ...otherLeaf, id: draft.id, code: 'x' },
        ],
      });
      await expect(store.publish(home, draft, publication)).resolves.toEqual({
        definitionId: draft.id,
        versionNo: 1,
      });
    });
    it('do not set the home version number or base', async () => {
      const { store, rows } = await build({
        drafts: [homeDraftRow],
        definitions: [{ ...approvedDefinition, ...otherLeaf }],
      });
      await expect(store.publish(home, draft, publication)).resolves.toEqual({
        definitionId: draft.id,
        versionNo: 1,
      });
      expect(rows.definitions[1]).toMatchObject(homeLeaf);
      expect(rows.receipts[0]).toMatchObject(homeLeaf);
    });
  });

  it('serialises publication per tenant and school', async () => {
    const { store, tx } = await build({ drafts: [homeDraftRow] });
    await store.publish(home, draft, publication);
    const [lock] = tx.$executeRaw.mock.calls[0] as [{ values: string[] }];
    expect(lock.values[0]).toContain('tenant-1');
    expect(lock.values[0]).toContain('school-1');
    expect(writeAuditWithFact).toHaveBeenCalledWith(expect.anything(), {
      data: expect.objectContaining({
        tenant_id: 'tenant-1',
        school_id: 'school-1',
        user_id: 'reviewer-1',
      }),
    });
  });
  it('serialises drafting per tenant and school', async () => {
    const { store, tx } = await build();
    await store.createDraft(home, draft);
    const [lock] = tx.$executeRaw.mock.calls[0] as [{ values: string[] }];
    expect(lock.values[0]).toContain('tenant-1');
    expect(lock.values[0]).toContain('school-1');
  });
  it('refuses a draft intent replayed by another actor', async () => {
    const { store } = await build({ drafts: [homeDraftRow] });
    await expect(
      store.createDraft(home, { ...draft, createdBy: 'author-2' }),
    ).rejects.toMatchObject({
      response: { code: 'INDICATOR.DEFINITION.CONFLICT' },
    });
  });
  it('refuses an unapproved definition as a correction base', async () => {
    const { store } = await build({
      definitions: [{ ...approvedDefinition, approved_by: null }],
    });
    await expect(
      store.createDraft(home, { ...draft, baseDefinitionId: 'base-1' }),
    ).rejects.toMatchObject({
      response: { code: 'INDICATOR.DEFINITION.CONFLICT' },
    });
  });
});

describe('Feature 63 FR-013/FR-014 refusals reach the service boundary', () => {
  async function service() {
    const store = {
      createDraft: jest.fn(),
      findDraft: jest.fn().mockResolvedValue(draft),
      publish: jest.fn(),
    };
    const module = await Test.createTestingModule({
      providers: [
        ParticipationDefinitionLifecycleService,
        { provide: ParticipationDefinitionLifecycleStore, useValue: store },
        {
          provide: ParticipationDefinitionApprover,
          useValue: { isNamedApprover: () => Promise.resolve(true) },
        },
        {
          provide: ParticipationDefinitionApproverDirectory,
          useValue: { hasNamedApprover: () => Promise.resolve(true) },
        },
      ],
    }).compile();
    return {
      lifecycle: module.get(ParticipationDefinitionLifecycleService),
      store,
    };
  }

  it.each([
    [{ reason: ' ' }, 'INDICATOR.DEFINITION.INVALID'],
    [{ windowDays: 367 }, 'INDICATOR.DEFINITION.INVALID'],
    [{ inputs: ['private_messages'] }, 'INDICATOR_INPUT_NOT_PERMITTED'],
    [{ formulaRef: 'quality_score' }, 'INDICATOR_FORMULA_NOT_PERMITTED'],
  ])('stores no draft for %p', async (change, code) => {
    const { lifecycle, store } = await service();
    await expect(
      lifecycle.draft(home, 'author-1', { ...input, ...change }),
    ).rejects.toMatchObject({ response: { code } });
    expect(store.createDraft).not.toHaveBeenCalled();
  });
  it.each([{ reason: '' }, { evidenceRef: '' }, { evidenceProvenance: ' ' }])(
    'publishes nothing on blank approval evidence %p',
    async (change) => {
      const { lifecycle, store } = await service();
      await expect(
        lifecycle.publish(
          home,
          'reviewer-1',
          draft.id,
          'publish-intent',
          { ...publication, ...change },
          publication.approvedAt,
        ),
      ).rejects.toMatchObject({
        response: { code: 'INDICATOR.DEFINITION.INVALID' },
      });
      expect(store.findDraft).not.toHaveBeenCalled();
      expect(store.publish).not.toHaveBeenCalled();
    },
  );
});
