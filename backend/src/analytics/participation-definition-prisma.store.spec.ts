import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';
import { ParticipationDefinitionPrismaStore } from './participation-definition-prisma.store';
import {
  ParticipationDefinitionDraft,
  ParticipationDefinitionPublication,
} from './participation-definition-lifecycle.helper';
import {
  draftData,
  toDefinitionDraft,
} from './participation-definition-persistence.helper';

jest.mock('../audit/integrity/audit-legacy-with-fact.helper', () => ({
  writeAuditWithFact: jest.fn(),
}));
const scope = { tenantId: 'tenant-1', organizationId: 'school-1' };
const leaf = {
  tenant_id: scope.tenantId,
  organization_id: scope.organizationId,
};
const draft: ParticipationDefinitionDraft = {
  id: 'draft-1',
  intentId: 'draft-intent-1',
  createdBy: 'author-1',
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
const stored = {
  ...draftData(scope, draft),
  id: draft.id,
  created_at: new Date('2026-12-22'),
};
const publication: ParticipationDefinitionPublication = {
  intentId: 'publish-intent-1',
  approvedBy: 'reviewer-1',
  approvedAt: new Date('2026-12-22'),
  reason: 'approved',
  evidenceRef: 'review-1',
  evidenceProvenance: 'school',
};
const receipt = {
  ...leaf,
  id: draft.id,
  intent_id: publication.intentId,
  created_by: draft.createdBy,
  approved_by: publication.approvedBy,
  approved_at: publication.approvedAt,
  reason: publication.reason,
  evidence_ref: publication.evidenceRef,
  evidence_provenance: publication.evidenceProvenance,
};
const definition = {
  id: draft.id,
  version_no: 1,
  effective_from: draft.effectiveFrom,
};

async function build() {
  const tx = {
    $executeRaw: jest.fn(),
    participation_definition_drafts: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: draft.id }),
    },
    participation_definition_publications: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(),
    },
    participation_indicator_definitions: {
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest.fn(),
      create: jest.fn(),
    },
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
  return { store: module.get(ParticipationDefinitionPrismaStore), tx, prisma };
}

beforeEach(() => {
  jest.mocked(writeAuditWithFact).mockReset();
});

describe('J117 append-only definition persistence', () => {
  it('inserts a draft and uses the existing transactional audit writer', async () => {
    const { store, tx } = await build();
    expect(await store.createDraft(scope, draft)).toEqual({
      draftId: draft.id,
    });
    expect(tx.participation_definition_drafts.create).toHaveBeenCalledWith({
      data: draftData(scope, draft),
      select: { id: true },
    });
    expect(tx.$executeRaw.mock.calls[0][0].values[0]).toContain('tenant-1');
    expect(tx.$executeRaw.mock.calls[0][0].values[0]).toContain('school-1');
    expect(writeAuditWithFact).toHaveBeenCalledWith(tx, {
      data: expect.objectContaining({
        user_id: draft.createdBy,
        school_id: scope.organizationId,
        tenant_id: scope.tenantId,
        action: 'participation.definition.drafted',
      }),
    });
    expect(
      jest.mocked(writeAuditWithFact).mock.calls[0][1].data,
    ).not.toHaveProperty('organization_id');
  });
  it('replays a draft intent only for the same actor and semantic input', async () => {
    const { store, tx } = await build();
    tx.participation_definition_drafts.findFirst.mockResolvedValue(stored);
    expect(await store.createDraft(scope, draft)).toEqual({
      draftId: draft.id,
    });
    await expect(
      store.createDraft(scope, { ...draft, reason: 'changed' }),
    ).rejects.toMatchObject({
      response: { code: 'INDICATOR.DEFINITION.CONFLICT' },
    });
    expect(tx.participation_definition_drafts.create).not.toHaveBeenCalled();
  });
  it('checks the supplied base in the same tenant, school and code', async () => {
    const { store, tx } = await build();
    await expect(
      store.createDraft(scope, { ...draft, baseDefinitionId: 'base-1' }),
    ).rejects.toMatchObject({
      response: { code: 'INDICATOR.DEFINITION.CONFLICT' },
    });
    tx.participation_indicator_definitions.findFirst.mockResolvedValue(
      definition,
    );
    await store.createDraft(scope, { ...draft, baseDefinitionId: 'base-1' });
    expect(
      tx.participation_indicator_definitions.findFirst,
    ).toHaveBeenLastCalledWith({
      where: {
        ...leaf,
        id: 'base-1',
        code: draft.code,
        approved_by: { not: null },
      },
    });
  });
  it('scopes an empty read, maps a populated read, and refuses corrupt stored inputs', async () => {
    const { store, tx } = await build();
    expect(await store.findDraft(scope, draft.id)).toBeNull();
    tx.participation_definition_drafts.findFirst.mockResolvedValue(stored);
    expect(await store.findDraft(scope, draft.id)).toEqual(draft);
    expect(
      tx.participation_definition_drafts.findFirst,
    ).toHaveBeenLastCalledWith({ where: { ...leaf, id: draft.id } });
    expect(() => toDefinitionDraft({ ...stored, inputs: {} })).toThrow(
      'INDICATOR.DEFINITION.STORED_INPUT_INVALID',
    );
    expect(() => toDefinitionDraft({ ...stored, inputs: [1] })).toThrow(
      'INDICATOR.DEFINITION.STORED_INPUT_INVALID',
    );
  });
  it.each(['reviewer-1', null])(
    '[FR-017] lists the approver %s as recorded, never as an empty value',
    async (approver) => {
      const { store, tx } = await build();
      tx.participation_indicator_definitions.findMany.mockResolvedValue([
        {
          ...definition,
          code: draft.code,
          inputs: draft.inputs,
          window_days: draft.windowDays,
          formula_ref: draft.formulaRef,
          permitted_use: draft.permittedUse,
          approved_by: approver,
          effective_to: null,
          created_at: new Date('2026-12-22'),
        },
      ]);
      const page = await store.listVersions(scope, {});
      expect(page.data.map((row) => row.approvedBy)).toEqual([approver]);
    },
  );
  it('publishes by INSERT only, binding the exact definition to approval evidence', async () => {
    const { store, tx } = await build();
    tx.participation_definition_drafts.findFirst.mockResolvedValue(stored);
    expect(await store.publish(scope, draft, publication)).toEqual({
      definitionId: draft.id,
      versionNo: 1,
    });
    expect(tx.participation_indicator_definitions.create).toHaveBeenCalledWith({
      data: {
        ...leaf,
        id: draft.id,
        code: draft.code,
        version_no: 1,
        inputs: draft.inputs,
        window_days: draft.windowDays,
        formula_ref: draft.formulaRef,
        permitted_use: draft.permittedUse,
        approved_by: publication.approvedBy,
        effective_from: draft.effectiveFrom,
        effective_to: null,
      },
    });
    expect(
      tx.participation_definition_publications.create,
    ).toHaveBeenCalledWith({ data: receipt });
    expect(writeAuditWithFact).toHaveBeenCalledWith(tx, {
      data: expect.objectContaining({
        action: 'participation.definition.published',
        changes: { version_no: 1, supersedes_id: null },
      }),
    });
    expect(
      jest.mocked(writeAuditWithFact).mock.calls[0][1].data,
    ).not.toHaveProperty('organization_id');
  });
  it('retains a prior version and appends a later correction with its base link', async () => {
    const { store, tx } = await build();
    tx.participation_definition_drafts.findFirst.mockResolvedValue({
      ...stored,
      base_definition_id: 'base-1',
    });
    tx.participation_indicator_definitions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        ...definition,
        id: 'base-1',
        effective_from: new Date('2026-01-01'),
      });
    expect(await store.publish(scope, draft, publication)).toEqual({
      definitionId: draft.id,
      versionNo: 2,
    });
    expect(
      tx.participation_indicator_definitions.create.mock.calls[0][0].data
        .version_no,
    ).toBe(2);
  });
  it('refuses a missing draft or self approval even at the store boundary', async () => {
    const { store, tx } = await build();
    await expect(
      store.publish(scope, draft, publication),
    ).rejects.toMatchObject({
      response: { code: 'INDICATOR.DEFINITION.NOT_FOUND' },
    });
    tx.participation_definition_drafts.findFirst.mockResolvedValue(stored);
    await expect(
      store.publish(scope, draft, {
        ...publication,
        approvedBy: draft.createdBy,
      }),
    ).rejects.toMatchObject({
      response: { code: 'INDICATOR.DEFINITION.CONFLICT' },
    });
  });
  it('replays after the effective window without creating or reevaluating anything', async () => {
    const { store, tx } = await build();
    tx.participation_definition_drafts.findFirst.mockResolvedValue(stored);
    tx.participation_definition_publications.findFirst.mockResolvedValue(
      receipt,
    );
    tx.participation_indicator_definitions.findFirst.mockResolvedValue(
      definition,
    );
    expect(
      await store.publish(scope, draft, {
        ...publication,
        approvedAt: new Date('2028-01-01'),
      }),
    ).toEqual({ definitionId: draft.id, versionNo: 1 });
    expect(
      tx.participation_indicator_definitions.create,
    ).not.toHaveBeenCalled();
    expect(writeAuditWithFact).not.toHaveBeenCalled();
  });
  it.each([
    { id: 'other-draft' },
    { approved_by: 'other-reviewer' },
    { reason: 'changed' },
    { evidence_ref: 'changed' },
    { evidence_provenance: 'changed' },
  ])('refuses changed publication intent semantics %p', async (change) => {
    const { store, tx } = await build();
    tx.participation_definition_drafts.findFirst.mockResolvedValue(stored);
    tx.participation_definition_publications.findFirst.mockResolvedValue({
      ...receipt,
      ...change,
    });
    // A definition exists, so only the content comparison can refuse.
    tx.participation_indicator_definitions.findFirst.mockResolvedValue(
      definition,
    );
    await expect(
      store.publish(scope, draft, publication),
    ).rejects.toMatchObject({
      response: { code: 'INDICATOR.DEFINITION.CONFLICT' },
    });
    expect(
      tx.participation_indicator_definitions.create,
    ).not.toHaveBeenCalled();
  });
  it.each([true, false])(
    'refuses inconsistent existing definition/receipt state %s',
    async (hasReceipt) => {
      const { store, tx } = await build();
      tx.participation_definition_drafts.findFirst.mockResolvedValue(stored);
      tx.participation_definition_publications.findFirst.mockResolvedValue(
        hasReceipt ? receipt : null,
      );
      tx.participation_indicator_definitions.findFirst.mockResolvedValue(
        hasReceipt ? null : definition,
      );
      await expect(
        store.publish(scope, draft, publication),
      ).rejects.toMatchObject({
        response: { code: 'INDICATOR.DEFINITION.CONFLICT' },
      });
    },
  );
  it.each([
    { id: 'stale-base', effective_from: new Date('2026-01-01') },
    { id: 'base-1', effective_from: draft.effectiveFrom },
  ])('refuses a stale base or non-later correction %p', async (latest) => {
    const { store, tx } = await build();
    tx.participation_definition_drafts.findFirst.mockResolvedValue({
      ...stored,
      base_definition_id: 'base-1',
    });
    tx.participation_indicator_definitions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(latest);
    await expect(
      store.publish(scope, draft, publication),
    ).rejects.toMatchObject({
      response: { code: 'INDICATOR.DEFINITION.CONFLICT' },
    });
  });
  it('refuses backdated publication but propagates failed audits without success', async () => {
    const { store, tx } = await build();
    tx.participation_definition_drafts.findFirst.mockResolvedValue(stored);
    await expect(
      store.publish(scope, draft, {
        ...publication,
        approvedAt: new Date('2028-01-01'),
      }),
    ).rejects.toMatchObject({
      response: { code: 'INDICATOR.DEFINITION.LATER_EVALUATIONS_ONLY' },
    });
    expect(
      tx.participation_indicator_definitions.create,
    ).not.toHaveBeenCalled();
    jest
      .mocked(writeAuditWithFact)
      .mockRejectedValueOnce(new Error('AUDIT_WRITE_FAILED'));
    await expect(store.publish(scope, draft, publication)).rejects.toThrow(
      'AUDIT_WRITE_FAILED',
    );
  });
});
