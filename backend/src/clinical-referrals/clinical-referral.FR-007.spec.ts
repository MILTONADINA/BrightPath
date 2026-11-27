import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { getMetadataStorage } from 'class-validator';
import { ClinicalReferralController } from './clinical-referral.controller';
import { ClinicalReferralService } from './clinical-referral.service';
import {
  UnconfiguredReferralAuthority,
  UnconfiguredReferralDispatch,
  type ReferralAuthorityPort,
  type ReferralDispatchPort,
} from './clinical-referral.ports';
import {
  IssueClinicalReferralDto,
  UpdateClinicalReferralDto,
} from './dto/clinical-referral.dto';
import { RELEASE_OPERATION_DISABLED_KEY } from '../common/decorators/release-operation-disabled.decorator';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * FR-007 / US-07.7 (BP-HEALTH-REFERRAL-001) behaviour spec. A referral is issued or
 * updated under current issuing and recipient authority; only the minimum
 * projection is dispatched; dispatch outcome and clinician follow-up are separate
 * states; nothing is claimed as received. The routes are release-gated (FR-009).
 */

// Widening the mock to object keeps the cast a narrowing one, not a double cast.
const asPrisma = (value: object) => value as PrismaService;

const TENANT = 'tenant-1';
const SCHOOL = 'school-a';
const OTHER_SCHOOL = 'school-b';
const ACTOR = 'user-nurse-1';
const LEARNER = 'stu-a';
const RECIPIENT = 'clinic-ext-7';
const INTENT = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const INTENT_2 = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const SCOPE = { tenantWide: false, organizationIds: [SCHOOL] };

const issueDto = (over: Partial<IssueClinicalReferralDto> = {}) =>
  Object.assign(new IssueClinicalReferralDto(), {
    learner_id: LEARNER,
    intent_id: INTENT,
    recipient_ref: RECIPIENT,
    purpose_code: 'specialist-review',
    minimum_summary: 'Requests a specialist vision review.',
    ...over,
  });

const updateDto = (over: Partial<UpdateClinicalReferralDto> = {}) =>
  Object.assign(new UpdateClinicalReferralDto(), {
    intent_id: INTENT_2,
    base_version_no: 1,
    recipient_ref: RECIPIENT,
    purpose_code: 'specialist-review',
    minimum_summary: 'Requests a specialist vision review, urgent.',
    ...over,
  });

type Row = Record<string, unknown>;

/** Equality-filter store: every where key must match the row exactly. */
const matches = (row: Row, where: Row) =>
  Object.entries(where).every(([k, v]) => row[k] === v);

describe('FR-007 minimum-data clinical referral', () => {
  let rows: Row[];
  let prisma: {
    students: { findFirst: jest.Mock };
    clinical_referrals: {
      findFirst: jest.Mock;
      create: jest.Mock;
      updateMany: jest.Mock;
    };
  };
  let authority: {
    hasIssuingAuthority: jest.Mock;
    recipientHasAuthority: jest.Mock;
  };
  let dispatch: { isConfigured: jest.Mock; send: jest.Mock };
  let service: ClinicalReferralService;

  const build = (
    auth: ReferralAuthorityPort,
    dispatcher: ReferralDispatchPort,
  ) => new ClinicalReferralService(asPrisma(prisma), auth, dispatcher);

  beforeEach(() => {
    rows = [];
    prisma = {
      students: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: LEARNER, organization_id: SCHOOL }),
      },
      clinical_referrals: {
        findFirst: jest.fn(async ({ where }) => {
          return rows.find((r) => matches(r, where)) ?? null;
        }),
        create: jest.fn(async ({ data }) => {
          const row = {
            id: `ref-${rows.length + 1}`,
            version_no: 1,
            dispatch_state: 'pending',
            follow_up_state: 'open',
            ...data,
          };
          rows.push(row);
          return row;
        }),
        updateMany: jest.fn(async ({ where, data }) => {
          const hit = rows.filter((r) => matches(r, where));
          hit.forEach((r) => Object.assign(r, data));
          return { count: hit.length };
        }),
      },
    };
    authority = {
      hasIssuingAuthority: jest.fn().mockResolvedValue(true),
      recipientHasAuthority: jest.fn().mockResolvedValue(true),
    };
    dispatch = {
      isConfigured: jest.fn().mockReturnValue(true),
      send: jest.fn().mockResolvedValue('sent'),
    };
    service = build(
      authority as ReferralAuthorityPort,
      dispatch as ReferralDispatchPort,
    );
  });

  it('FR-007 the referral routes are release-gated, so no success path is reachable', () => {
    expect(
      Reflect.getMetadata(
        RELEASE_OPERATION_DISABLED_KEY,
        ClinicalReferralController,
      ),
    ).toBe('clinical-referral');
  });

  it('FR-007 the request DTO carries no health record, diagnosis or treatment field', () => {
    const fields = [
      ...new Set(
        getMetadataStorage()
          .getTargetValidationMetadatas(
            IssueClinicalReferralDto,
            '',
            true,
            false,
          )
          .map((m) => m.propertyName),
      ),
    ].sort();
    expect(fields).toEqual(
      [
        'intent_id',
        'learner_id',
        'minimum_summary',
        'purpose_code',
        'recipient_ref',
      ].sort(),
    );
  });

  it('FR-007 a learner outside the actor school answers as not found and nothing is written or sent', async () => {
    prisma.students.findFirst.mockResolvedValue({
      id: LEARNER,
      organization_id: OTHER_SCHOOL,
    });
    await expect(
      service.issue(TENANT, ACTOR, SCOPE, issueDto()),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.clinical_referrals.create).not.toHaveBeenCalled();
    expect(dispatch.send).not.toHaveBeenCalled();
  });

  it('FR-007 without current issuing authority nothing is written or sent', async () => {
    const denied = build(
      new UnconfiguredReferralAuthority(),
      dispatch as ReferralDispatchPort,
    );
    await expect(
      denied.issue(TENANT, ACTOR, SCOPE, issueDto()),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.clinical_referrals.create).not.toHaveBeenCalled();
    expect(dispatch.send).not.toHaveBeenCalled();
  });

  it('FR-007 a recipient without current authority is refused before anything is written', async () => {
    authority.recipientHasAuthority.mockResolvedValue(false);
    await expect(
      service.issue(TENANT, ACTOR, SCOPE, issueDto()),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.clinical_referrals.create).not.toHaveBeenCalled();
  });

  it('FR-007 with no dispatch adapter the referral stays pending and is never sent', async () => {
    const noAdapter = build(
      authority as ReferralAuthorityPort,
      new UnconfiguredReferralDispatch(),
    );
    const result = await noAdapter.issue(TENANT, ACTOR, SCOPE, issueDto());
    expect(result).toMatchObject({
      version_no: 1,
      dispatch_state: 'pending',
      follow_up_state: 'open',
    });
    expect(rows[0].dispatch_state).toBe('pending');
  });

  it('FR-007 dispatch sends only the minimum projection, and "sent" is never reported as received', async () => {
    const result = await service.issue(TENANT, ACTOR, SCOPE, issueDto());
    expect(dispatch.send).toHaveBeenCalledTimes(1);
    const projection = dispatch.send.mock.calls[0][0];
    expect(Object.keys(projection).sort()).toEqual(
      [
        'learner_ref',
        'minimum_summary',
        'purpose_code',
        'recipient_ref',
        'referral_id',
        'version_no',
      ].sort(),
    );
    expect(result).toMatchObject({
      dispatch_state: 'sent',
      follow_up_state: 'open',
    });
    expect(JSON.stringify(result)).not.toMatch(/received/i);
  });

  it('FR-007 a lost dispatch response is recorded as outcome_unknown while clinician follow-up stays open', async () => {
    dispatch.send.mockRejectedValue(new Error('connection reset'));
    const result = await service.issue(TENANT, ACTOR, SCOPE, issueDto());
    expect(result).toMatchObject({
      dispatch_state: 'outcome_unknown',
      follow_up_state: 'open',
    });
    expect(rows[0]).toMatchObject({
      dispatch_state: 'outcome_unknown',
      follow_up_state: 'open',
    });
  });

  it('FR-007 an update appends version 2, re-dispatches the minimum projection, and keeps dispatch and follow-up separate', async () => {
    const issued = await service.issue(TENANT, ACTOR, SCOPE, issueDto());
    const updated = await service.update(
      TENANT,
      ACTOR,
      SCOPE,
      issued.id,
      updateDto(),
    );
    expect(updated).toMatchObject({
      version_no: 2,
      dispatch_state: 'sent',
      follow_up_state: 'open',
    });
    expect(dispatch.send).toHaveBeenCalledTimes(2);
    expect(dispatch.send.mock.calls[1][0]).toMatchObject({
      version_no: 2,
      minimum_summary: 'Requests a specialist vision review, urgent.',
    });
  });

  it('FR-007 an update based on a stale version is refused and writes nothing', async () => {
    const issued = await service.issue(TENANT, ACTOR, SCOPE, issueDto());
    await expect(
      service.update(
        TENANT,
        ACTOR,
        SCOPE,
        issued.id,
        updateDto({ base_version_no: 4 }),
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(rows[0].version_no).toBe(1);
  });

  it('FR-007 a lost compare-and-swap writes no new version and is not dispatched', async () => {
    const issued = await service.issue(TENANT, ACTOR, SCOPE, issueDto());
    dispatch.send.mockClear();
    prisma.clinical_referrals.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(
      service.update(TENANT, ACTOR, SCOPE, issued.id, updateDto()),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(dispatch.send).not.toHaveBeenCalled();
  });

  it('FR-007 a replayed issue intent returns the original, and a reused intent for other content conflicts', async () => {
    await service.issue(TENANT, ACTOR, SCOPE, issueDto());
    const replay = await service.issue(TENANT, ACTOR, SCOPE, issueDto());
    expect(replay).toMatchObject({ version_no: 1, replayed: true });
    expect(rows).toHaveLength(1);
    await expect(
      service.issue(
        TENANT,
        ACTOR,
        SCOPE,
        issueDto({ purpose_code: 'other-purpose' }),
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('BP-HEALTH-REFERRAL-001 dispatches only the minimum projection without the whole health record', async () => {
    const result = await service.issue(TENANT, ACTOR, SCOPE, issueDto());
    expect(dispatch.send).toHaveBeenCalledTimes(1);
    const projection = dispatch.send.mock.calls[0][0];
    expect(Object.keys(projection)).not.toContain('diagnosis');
    expect(Object.keys(projection)).not.toContain('health_record');
    expect(result).toMatchObject({
      dispatch_state: 'sent',
      follow_up_state: 'open',
    });
    expect(JSON.stringify(result)).not.toMatch(/received/i);
  });

  it('BP-HEALTH-REFERRAL-001 FR-007: issues and updates a minimum-data referral under issuing and recipient authority; sent is never received and follow-up stays separate', async () => {
    // issuing authority and recipient authority are both required before any write
    const denied = build(
      new UnconfiguredReferralAuthority(),
      dispatch as ReferralDispatchPort,
    );
    await expect(
      denied.issue(TENANT, ACTOR, SCOPE, issueDto()),
    ).rejects.toBeInstanceOf(ForbiddenException);
    authority.recipientHasAuthority.mockResolvedValueOnce(false);
    await expect(
      service.issue(TENANT, ACTOR, SCOPE, issueDto()),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.clinical_referrals.create).not.toHaveBeenCalled();
    expect(dispatch.send).not.toHaveBeenCalled();

    // issue: only the minimum projection leaves; sent is not received
    const issued = await service.issue(TENANT, ACTOR, SCOPE, issueDto());
    const projection = dispatch.send.mock.calls[0][0];
    expect(Object.keys(projection).sort()).toEqual(
      [
        'learner_ref',
        'minimum_summary',
        'purpose_code',
        'recipient_ref',
        'referral_id',
        'version_no',
      ].sort(),
    );
    expect(issued).toMatchObject({
      dispatch_state: 'sent',
      follow_up_state: 'open',
    });
    expect(JSON.stringify(issued)).not.toMatch(/received/i);
    expect(rows[0]).toMatchObject({ tenant_id: TENANT });

    // update appends version 2, re-dispatches the minimum projection
    const updated = await service.update(
      TENANT,
      ACTOR,
      SCOPE,
      issued.id,
      updateDto(),
    );
    expect(updated).toMatchObject({
      version_no: 2,
      dispatch_state: 'sent',
      follow_up_state: 'open',
    });
    expect(Object.keys(dispatch.send.mock.calls[1][0]).sort()).toEqual(
      Object.keys(projection).sort(),
    );

    // a lost dispatch response is its own state; follow-up is not changed by it
    dispatch.send.mockRejectedValueOnce(new Error('connection reset'));
    const lost = await service.issue(
      TENANT,
      ACTOR,
      SCOPE,
      issueDto({ intent_id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee' }),
    );
    expect(lost).toMatchObject({
      dispatch_state: 'outcome_unknown',
      follow_up_state: 'open',
    });
  });
});
