/**
 * Feature 72 (BPB-LMS-VIDEO-PROVIDER) row spec US-72.1: approve each video
 * operation independently.
 *
 * Independent test (spec): install a video SDK without current account,
 * privacy or accessibility evidence, then omit each required input in turn;
 * every dependent operation stays disabled and names its missing evidence.
 * Driven through the operator/admin profile view (LmsVideoProviderProfileService)
 * and the dependent entry points (schedule/join route guard, record service).
 *
 * Written per the 2026-11-10 owner order; NOT run by the coder.
 */
import { Reflector } from '@nestjs/core';
import type { ExecutionContext } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  VIDEO_APPROVAL_INPUTS,
  VIDEO_OPERATIONS,
  type VideoApprovalInput,
} from '../common/graph-lms-video-provider-policy-helper';
import { LmsVideoProviderProfileService } from './lms-video-provider-profile.service';
import type {
  LmsVideoActor,
  ProfileFactRow,
} from './lms-video-provider.helper';
import { LmsVideoLessonsController } from '../lms/video/lms-video-lessons.controller';
import { LmsVideoOperationGuard } from '../lms/video/lms-video-lessons.helper';
import { VideoRecordingAuthority } from '../lms/video-recording/video-recording-authority.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';

const actor: LmsVideoActor = {
  userId: '44444444-4444-4444-8444-444444444444',
  tenantId: TENANT,
  organizationId: ORG,
  operation: 'lms-video-provider.profile.read',
};

const FIELD: Record<
  Exclude<VideoApprovalInput, 'release_profile'>,
  keyof ProfileFactRow
> = {
  provider: 'provider_ref',
  account: 'account_ref',
  country: 'country_code',
  age: 'age_policy_ref',
  privacy: 'privacy_evidence_ref',
  accessibility: 'accessibility_evidence_ref',
  credential_custody: 'custody_ref',
  webhook_reconciliation: 'webhook_reconciliation_ref',
  outage: 'outage_ref',
  residency_retention: 'residency_retention_ref',
  cost_owner: 'cost_owner_ref',
  kill_switch: 'kill_switch_ref',
};
const STORED_INPUTS = Object.keys(FIELD) as (keyof typeof FIELD)[];

function fullRow(operation: string): ProfileFactRow {
  return {
    operation,
    provider_ref: 'prov_ref_0001',
    account_ref: 'acct_ref_0001',
    country_code: 'KE',
    age_policy_ref: 'age_ref_0001',
    privacy_evidence_ref: 'priv_ref_0001',
    accessibility_evidence_ref: 'a11y_ref_0001',
    custody_ref: 'cust_ref_0001',
    webhook_reconciliation_ref: 'hook_ref_0001',
    outage_ref: 'outg_ref_0001',
    residency_retention_ref: 'resd_ref_0001',
    cost_owner_ref: 'cost_ref_0001',
    kill_switch_ref: 'kill_ref_0001',
    kill_switch_tripped: false,
  };
}

async function view(rows: ProfileFactRow[]) {
  const findMany = jest.fn().mockResolvedValue(rows);
  const service = new LmsVideoProviderProfileService({
    lms_video_provider_profiles: { findMany },
  } as never);
  const result = await service.readProfile(actor);
  return { result, findMany };
}

function operationContext(handler: unknown): ExecutionContext {
  return {
    getHandler: () => handler,
    getClass: () => LmsVideoLessonsController,
    switchToHttp: () => ({ getRequest: () => ({ headers: {} }) }),
  } as unknown as ExecutionContext;
}

describe('US-72.1 Approve each video operation independently', () => {
  it('US-72.1: an installed SDK with no current account, privacy or accessibility evidence enables no operation and names the gaps', async () => {
    const rows = VIDEO_OPERATIONS.map((operation) => ({
      ...fullRow(operation),
      account_ref: null,
      privacy_evidence_ref: null,
      accessibility_evidence_ref: null,
    }));
    const { result, findMany } = await view(rows);
    expect(findMany.mock.calls[0][0].where).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
    });
    for (const op of result.operations) {
      expect(op.enabled).toBe(false);
      expect(op.missing).toEqual([
        'release_profile',
        'account',
        'privacy',
        'accessibility',
      ]);
    }
  });

  it.each(
    VIDEO_OPERATIONS.flatMap((operation) =>
      STORED_INPUTS.map((input) => [operation, input] as const),
    ),
  )(
    'US-72.1: omitting %s evidence input %s in turn keeps it disabled and names it',
    async (operation, input) => {
      const rows = VIDEO_OPERATIONS.map((op) =>
        op === operation
          ? { ...fullRow(op), [FIELD[input]]: null }
          : fullRow(op),
      );
      const { result } = await view(rows);
      const target = result.operations.find((o) => o.operation === operation);
      expect(target?.enabled).toBe(false);
      // Release 1: no signed profile lists any video operation, so it is named too.
      expect(target?.missing).toEqual(['release_profile', input]);
      expect(target?.present).not.toContain(input);
      // The other operations are unaffected by this omission.
      for (const other of result.operations.filter(
        (o) => o.operation !== operation,
      )) {
        expect(other.missing).toEqual(['release_profile']);
      }
    },
  );

  it("US-72.1: one operation's evidence never enables another", async () => {
    const { result } = await view([fullRow('schedule')]);
    const byOp = Object.fromEntries(
      result.operations.map((o) => [o.operation, o]),
    );
    expect(byOp.schedule.evidence_recorded).toBe(true);
    expect(byOp.join.evidence_recorded).toBe(false);
    expect(byOp.record.evidence_recorded).toBe(false);
    expect(byOp.join.missing).toEqual([...VIDEO_APPROVAL_INPUTS]);
    expect(byOp.record.missing).toEqual([...VIDEO_APPROVAL_INPUTS]);
  });

  it('US-72.1: listed provider brands enable nothing', async () => {
    for (const brand of ['Zoom', 'Google Meet', 'Microsoft Teams', 'Jitsi']) {
      const brandRow = Object.fromEntries(
        Object.entries(fullRow('join')).map(([k, v]) => [
          k,
          typeof v === 'string' && k !== 'operation' ? null : v,
        ]),
      ) as unknown as ProfileFactRow;
      const { result } = await view([{ ...brandRow, provider_ref: brand }]);
      const join = result.operations.find((o) => o.operation === 'join');
      expect(join?.enabled).toBe(false);
      expect(join?.present).toEqual(['provider']);
      expect(JSON.stringify(result)).not.toContain(brand);
    }
  });

  it('US-72.1: the dependent schedule, join and record entry points stay disabled', async () => {
    const guard = new LmsVideoOperationGuard(new Reflector());
    for (const handler of [
      LmsVideoLessonsController.prototype.schedule,
      LmsVideoLessonsController.prototype.join,
    ]) {
      let code: string | undefined;
      try {
        guard.canActivate(operationContext(handler));
      } catch (error) {
        code = (error as DomainException).code;
      }
      expect(code).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
    }
    // Even complete stored evidence for `record` does not admit it without a
    // signed release-profile listing.
    const authority = new VideoRecordingAuthority(
      { grantedScope: () => Promise.resolve(null) },
      {
        recordOperationFacts: () =>
          Promise.resolve({
            ...fullRow('record'),
            operation: 'record' as const,
            release_profile_lists_operation: false,
          }),
      },
    );
    const verdict = await authority.recordOperation(TENANT);
    expect(verdict).toMatchObject({
      enabled: false,
      missing: ['release_profile'],
    });
    await expect(
      authority.assertRecordOperationEnabled(TENANT),
    ).rejects.toMatchObject({
      code: ErrorCode.LMS_VIDEO_RECORDING_NOT_AUTHORIZED,
    });
  });
});
