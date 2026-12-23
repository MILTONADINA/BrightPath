import { ContextIdFactory } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { ParticipationDefinitionLifecycleModule } from './participation-definition-lifecycle.module';
import { ParticipationDefinitionLifecycleService } from './participation-definition-lifecycle.service';
import {
  ParticipationDefinitionApprover,
  ParticipationDefinitionApproverDirectory,
  RefuseParticipationDefinitionApprover,
} from './participation-definition-approver.port';
import {
  ParticipationDefinitionInput,
  ParticipationDefinitionLifecycleStore,
  assertDefinitionInput,
} from './participation-definition-lifecycle.helper';

const scope = { tenantId: 'tenant-1', organizationId: 'school-1' };
const now = new Date('2026-12-22T12:00:00Z');
const input: ParticipationDefinitionInput = {
  intentId: 'intent-1',
  code: 'institution-count',
  inputs: ['materials_opened'],
  windowDays: 7,
  formulaRef: 'raw_count_sum',
  permittedUse: 'school-reviewed raw counts',
  effectiveFrom: new Date('2027-01-01T00:00:00Z'),
  effectiveTo: null,
  baseDefinitionId: null,
  reason: 'institution proposal',
  evidenceRef: 'school-record-1',
  evidenceProvenance: 'institution policy minutes',
};
const evidence = {
  reason: 'reviewed',
  evidenceRef: 'review-1',
  evidenceProvenance: 'school reviewer record',
};

async function build() {
  const store = {
    createDraft: jest.fn().mockResolvedValue({ draftId: 'draft-1' }),
    findDraft: jest
      .fn()
      .mockResolvedValue({ ...input, id: 'draft-1', createdBy: 'author-1' }),
    publish: jest
      .fn()
      .mockResolvedValue({ definitionId: 'draft-1', versionNo: 1 }),
  };
  const approvers = { isNamedApprover: jest.fn().mockResolvedValue(true) };
  const directory = { hasNamedApprover: jest.fn().mockResolvedValue(true) };
  const module = await Test.createTestingModule({
    providers: [
      ParticipationDefinitionLifecycleService,
      { provide: ParticipationDefinitionLifecycleStore, useValue: store },
      { provide: ParticipationDefinitionApprover, useValue: approvers },
      {
        provide: ParticipationDefinitionApproverDirectory,
        useValue: directory,
      },
    ],
  }).compile();
  return {
    service: module.get(ParticipationDefinitionLifecycleService),
    store,
    approvers,
  };
}

describe('J117 governed participation definition lifecycle (A1-A4)', () => {
  it('binds the grant adapter and real persistence store in its own module', async () => {
    const module = await Test.createTestingModule({
      imports: [ParticipationDefinitionLifecycleModule],
    })
      .overrideProvider(PrismaService)
      .useValue({})
      .compile();
    // The request carries no tenant or caller, so the grant answers no.
    const contextId = ContextIdFactory.create();
    module.registerRequestByContextId({}, contextId);
    const service = await module.resolve(
      ParticipationDefinitionLifecycleService,
      contextId,
    );
    await expect(service.draft(scope, 'admin-1', input)).rejects.toMatchObject({
      // FR-018: no answer means the school has named nobody.
      response: { code: 'INDICATOR.DEFINITION.APPROVER_NOT_NAMED' },
    });
    await module.close();
  });
  it('defaults to refusal rather than inferring an administrator grant', async () => {
    expect(
      await new RefuseParticipationDefinitionApprover().isNamedApprover(),
    ).toBe(false);
    const { service, approvers, store } = await build();
    approvers.isNamedApprover.mockResolvedValue(false);
    await expect(service.draft(scope, 'admin-1', input)).rejects.toMatchObject({
      response: { code: 'INDICATOR.DEFINITION.APPROVER_REQUIRED' },
    });
    await expect(
      service.publish(scope, 'admin-1', 'draft-1', 'approve-1', evidence, now),
    ).rejects.toMatchObject({
      response: { code: 'INDICATOR.DEFINITION.APPROVER_REQUIRED' },
    });
    expect(store.createDraft).not.toHaveBeenCalled();
    expect(store.findDraft).not.toHaveBeenCalled();
  });
  it('binds the school, closed family and actor, and persists no approval in a draft', async () => {
    const { service, store, approvers } = await build();
    expect(await service.draft(scope, 'author-1', input)).toEqual({
      draftId: 'draft-1',
    });
    expect(approvers.isNamedApprover).toHaveBeenCalledWith(
      'school-1',
      'analytics.participation_definition',
      'author-1',
    );
    expect(store.createDraft).toHaveBeenCalledWith(scope, {
      ...input,
      createdBy: 'author-1',
    });
    expect(store.createDraft.mock.calls[0][1]).not.toHaveProperty('approvedBy');
    expect(store.createDraft.mock.calls[0][1]).not.toHaveProperty('id');
  });
  it('refuses self approval before publication', async () => {
    const { service, store } = await build();
    await expect(
      service.publish(scope, 'author-1', 'draft-1', 'approve-1', evidence, now),
    ).rejects.toMatchObject({
      response: { code: 'INDICATOR.DEFINITION.SELF_APPROVAL' },
    });
    expect(store.publish).not.toHaveBeenCalled();
  });
  it('preserves an empty/not-found outcome without disclosing another school', async () => {
    const { service, store } = await build();
    store.findDraft.mockResolvedValue(null);
    await expect(
      service.publish(
        scope,
        'reviewer-1',
        'draft-1',
        'approve-1',
        evidence,
        now,
      ),
    ).rejects.toMatchObject({
      response: { code: 'INDICATOR.DEFINITION.NOT_FOUND' },
    });
    expect(store.findDraft).toHaveBeenCalledWith(scope, 'draft-1');
    expect(store.publish).not.toHaveBeenCalled();
  });
  it('forwards the exact immutable draft, approver evidence and timestamp', async () => {
    const { service, store } = await build();
    expect(
      await service.publish(
        scope,
        'reviewer-1',
        'draft-1',
        'approve-1',
        evidence,
        now,
      ),
    ).toEqual({ definitionId: 'draft-1', versionNo: 1 });
    expect(store.publish).toHaveBeenCalledWith(
      scope,
      { ...input, id: 'draft-1', createdBy: 'author-1' },
      {
        ...evidence,
        intentId: 'approve-1',
        approvedBy: 'reviewer-1',
        approvedAt: now,
      },
      expect.any(Function),
    );
  });
  it.each([
    ['', now],
    ['approve-1', new Date('invalid')],
  ])(
    'refuses an absent intent or invalid evaluation timestamp',
    async (intentId, date) => {
      const { service, store } = await build();
      await expect(
        service.publish(
          scope,
          'reviewer-1',
          'draft-1',
          intentId,
          evidence,
          date,
        ),
      ).rejects.toMatchObject({
        response: { code: 'INDICATOR.DEFINITION.LATER_EVALUATIONS_ONLY' },
      });
      expect(store.publish).not.toHaveBeenCalled();
    },
  );
  it('propagates an indeterminate persistence outcome without placeholder success', async () => {
    const { service, store } = await build();
    store.publish.mockRejectedValue(new Error('storage-unavailable'));
    await expect(
      service.publish(
        scope,
        'reviewer-1',
        'draft-1',
        'approve-1',
        evidence,
        now,
      ),
    ).rejects.toThrow('storage-unavailable');
  });
  it.each([
    { reason: '' },
    { evidenceRef: ' ' },
    { evidenceProvenance: '' },
    { intentId: '' },
    { code: ' ' },
    { permittedUse: '' },
    { windowDays: 0 },
    { windowDays: 367 },
    { windowDays: 1.5 },
    { effectiveFrom: new Date('invalid') },
    { effectiveTo: new Date('invalid') },
    { effectiveTo: input.effectiveFrom },
    { inputs: ['materials_opened', 'materials_opened'] },
  ])('refuses malformed policy input %p', (change) => {
    expect(() => assertDefinitionInput({ ...input, ...change })).toThrow(
      expect.objectContaining({
        response: { code: 'INDICATOR.DEFINITION.INVALID' },
      }),
    );
  });
  it.each([
    { inputs: [] },
    { inputs: ['private_message_content'] },
    { formulaRef: 'quality_score' },
  ])('keeps the existing raw-count-only contract %p', (change) => {
    expect(() => assertDefinitionInput({ ...input, ...change })).toThrow();
  });
  it('accepts an explicitly supplied finite future window without inventing values', () => {
    expect(() =>
      assertDefinitionInput({ ...input, effectiveTo: new Date('2027-02-01') }),
    ).not.toThrow();
  });
});
