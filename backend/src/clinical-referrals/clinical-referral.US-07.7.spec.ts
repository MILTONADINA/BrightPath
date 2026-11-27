// INV-VERIFY-024-CLASS: Enumerates every clinical-referrals production file and asserts none defines a receipt state literal.
import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import { ConflictException, RequestMethod } from '@nestjs/common';
import { METHOD_METADATA } from '@nestjs/common/constants';
import { ClinicalReferralController } from './clinical-referral.controller';
import { ClinicalReferralService } from './clinical-referral.service';
import type {
  ReferralAuthorityPort,
  ReferralDispatchPort,
  ReferralProjection,
} from './clinical-referral.ports';
import {
  IssueClinicalReferralDto,
  UpdateClinicalReferralDto,
} from './dto/clinical-referral.dto';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * US-07.7 (BP-HEALTH-REFERRAL-AC-001) independent test: issue a referral, lose
 * the dispatch response, and update it. The indeterminate referral is not
 * repeatable until reconciled; only the minimum fields leave on update; dispatch
 * outcome and clinician follow-up are separate states and nothing claims the
 * external clinician received it; the recipient gains no other access.
 * Driven through the controller over a stateful Prisma mock.
 */

const asPrisma = (value: object) => value as PrismaService;

const TENANT = 'tenant-us077';
const SCHOOL = 'school-leaf-a';
const CLINICIAN = 'user-clinician-us077';
const LEARNER = '11111111-1111-4111-8111-111111111111';
const RECIPIENT = 'ext-audiology-12';
const ISSUE_INTENT = '22222222-2222-4222-8222-222222222222';
const UPDATE_INTENT = '33333333-3333-4333-8333-333333333333';
const UPDATE_INTENT_2 = '44444444-4444-4444-8444-444444444444';

const PROJECTION_KEYS = [
  'learner_ref',
  'minimum_summary',
  'purpose_code',
  'recipient_ref',
  'referral_id',
  'version_no',
].sort();

const issueDto = () =>
  Object.assign(new IssueClinicalReferralDto(), {
    learner_id: LEARNER,
    intent_id: ISSUE_INTENT,
    recipient_ref: RECIPIENT,
    purpose_code: 'hearing-review',
    minimum_summary: 'Requests a hearing review after screening.',
  });

const updateDto = (over: Partial<UpdateClinicalReferralDto> = {}) =>
  Object.assign(new UpdateClinicalReferralDto(), {
    intent_id: UPDATE_INTENT,
    base_version_no: 1,
    recipient_ref: RECIPIENT,
    purpose_code: 'hearing-review',
    minimum_summary: 'Requests a hearing review; parent consent on file.',
    ...over,
  });

const req = () =>
  ({
    user: { tenant_id: TENANT, sub: CLINICIAN },
    organizationScope: { tenantWide: false, organizationIds: [SCHOOL] },
  }) as never;

type Row = Record<string, unknown>;

const matches = (row: Row, where: Row) =>
  Object.entries(where).every(([k, v]) => row[k] === v);

describe('US-07.7 issue or update a minimum-data referral', () => {
  let rows: Row[];
  let delegates: Set<string>;
  let raw: {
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
  let controller: ClinicalReferralController;

  beforeEach(() => {
    rows = [];
    delegates = new Set();
    raw = {
      students: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: LEARNER, organization_id: SCHOOL }),
      },
      clinical_referrals: {
        findFirst: jest.fn(
          async ({ where }: { where: Row }) =>
            rows.find((r) => matches(r, where)) ?? null,
        ),
        create: jest.fn(async ({ data }: { data: Row }) => {
          const row = {
            id: '55555555-5555-4555-8555-555555555555',
            version_no: 1,
            dispatch_state: 'pending',
            follow_up_state: 'open',
            ...data,
          };
          rows.push(row);
          return row;
        }),
        updateMany: jest.fn(
          async ({ where, data }: { where: Row; data: Row }) => {
            const hit = rows.filter((r) => matches(r, where));
            hit.forEach((r) => Object.assign(r, data));
            return { count: hit.length };
          },
        ),
      },
    };
    // Records every Prisma delegate the referral path touches.
    const prisma = new Proxy(raw, {
      get(target, prop) {
        delegates.add(String(prop));
        return (target as Record<string | symbol, unknown>)[prop];
      },
    });
    authority = {
      hasIssuingAuthority: jest.fn().mockResolvedValue(true),
      recipientHasAuthority: jest.fn().mockResolvedValue(true),
    };
    dispatch = {
      isConfigured: jest.fn().mockReturnValue(true),
      send: jest.fn().mockResolvedValue('sent'),
    };
    controller = new ClinicalReferralController(
      new ClinicalReferralService(
        asPrisma(prisma),
        authority as ReferralAuthorityPort,
        dispatch as ReferralDispatchPort,
      ),
    );
  });

  const loseDispatchResponse = () =>
    dispatch.send.mockRejectedValueOnce(new Error('socket hang up'));

  it('US-07.7 a lost dispatch response leaves the referral indeterminate, and an update is refused until it is reconciled', async () => {
    loseDispatchResponse();
    const issued = await controller.issue(issueDto(), req());
    expect(issued).toMatchObject({
      version_no: 1,
      dispatch_state: 'outcome_unknown',
      follow_up_state: 'open',
      replayed: false,
    });
    const before = { ...rows[0] };

    await expect(
      controller.update(issued.id, updateDto(), req()),
    ).rejects.toBeInstanceOf(ConflictException);
    // Nothing changed and nothing was sent a second time.
    expect(rows[0]).toEqual(before);
    expect(dispatch.send).toHaveBeenCalledTimes(1);
    expect(authority.hasIssuingAuthority).toHaveBeenCalledTimes(1);
  });

  it('US-07.7 repeating the issue with the same intent replays the indeterminate referral without dispatching again', async () => {
    loseDispatchResponse();
    const issued = await controller.issue(issueDto(), req());
    const repeat = await controller.issue(issueDto(), req());
    expect(repeat).toEqual({ ...issued, replayed: true });
    expect(repeat.dispatch_state).toBe('outcome_unknown');
    expect(raw.clinical_referrals.create).toHaveBeenCalledTimes(1);
    expect(dispatch.send).toHaveBeenCalledTimes(1);
  });

  it('US-07.7 once the indeterminate dispatch is reconciled, the update proceeds and is dispatched again', async () => {
    loseDispatchResponse();
    const issued = await controller.issue(issueDto(), req());
    // Out-of-band reconciliation: the operator confirms the earlier transmission.
    rows[0].dispatch_state = 'sent';
    const updated = await controller.update(issued.id, updateDto(), req());
    expect(updated).toMatchObject({
      id: issued.id,
      version_no: 2,
      dispatch_state: 'sent',
      follow_up_state: 'open',
      replayed: false,
    });
    expect(dispatch.send).toHaveBeenCalledTimes(2);
  });

  it('US-07.7 on update only the minimum projection leaves: no tenant, school, issuer, intent or digest', async () => {
    const issued = await controller.issue(issueDto(), req());
    await controller.update(issued.id, updateDto(), req());
    const sent = dispatch.send.mock.calls[1][0] as ReferralProjection;
    expect(Object.keys(sent).sort()).toEqual(PROJECTION_KEYS);
    expect(sent).toEqual({
      referral_id: issued.id,
      learner_ref: LEARNER,
      recipient_ref: RECIPIENT,
      purpose_code: 'hearing-review',
      minimum_summary: 'Requests a hearing review; parent consent on file.',
      version_no: 2,
    });
    const stored = rows[0];
    const leaked = JSON.stringify(sent);
    for (const internal of [
      stored.tenant_id,
      stored.organization_id,
      stored.issuer_actor_id,
      stored.intent_id,
      stored.effect_digest,
    ]) {
      expect(leaked).not.toContain(String(internal));
    }
  });

  it('US-07.7 dispatch state and follow-up state are separate: no dispatch outcome moves follow-up', async () => {
    const outcomes: Array<() => void> = [
      () => dispatch.send.mockResolvedValueOnce('sent'),
      () => dispatch.send.mockResolvedValueOnce('refused'),
      () => loseDispatchResponse(),
    ];
    const seen: Array<{ dispatch: unknown; follow: unknown }> = [];
    let id = '';
    let version = 1;
    for (const [i, arrange] of outcomes.entries()) {
      arrange();
      const result =
        i === 0
          ? await controller.issue(issueDto(), req())
          : await controller.update(
              id,
              updateDto({
                intent_id: i === 1 ? UPDATE_INTENT : UPDATE_INTENT_2,
                base_version_no: version,
              }),
              req(),
            );
      id = result.id;
      version = result.version_no;
      seen.push({
        dispatch: result.dispatch_state,
        follow: result.follow_up_state,
      });
    }
    expect(seen).toEqual([
      { dispatch: 'sent', follow: 'open' },
      { dispatch: 'refused', follow: 'open' },
      { dispatch: 'outcome_unknown', follow: 'open' },
    ]);
    // The dispatch recorder writes the dispatch state only, never follow-up.
    const dispatchWrites = raw.clinical_referrals.updateMany.mock.calls
      .map(([args]) => Object.keys((args as { data: Row }).data))
      .filter((keys) => !keys.includes('minimum_summary'));
    expect(dispatchWrites.length).toBe(3);
    for (const keys of dispatchWrites) {
      expect(keys.sort()).toEqual(['dispatch_state', 'updated_at']);
    }
  });

  it('US-07.7 nothing claims the external clinician received the referral', async () => {
    const issued = await controller.issue(issueDto(), req());
    expect(issued.dispatch_state).toBe('sent');
    expect(JSON.stringify(issued)).not.toMatch(
      /receiv|deliver|acknowledg|read_at|seen/i,
    );
    expect(Object.keys(issued).sort()).toEqual(
      [
        'dispatch_state',
        'follow_up_state',
        'id',
        'replayed',
        'version_no',
      ].sort(),
    );
    // No production source in the module defines a receipt state.
    const dir = __dirname;
    for (const file of readdirSync(dir).filter(
      (f) => f.endsWith('.ts') && !f.endsWith('.spec.ts'),
    )) {
      const code = readFileSync(join(dir, file), 'utf8')
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/\/\/.*$/gm, '');
      expect({
        file,
        hit:
          /['"`](received|delivered|acknowledged)['"`]/.exec(code)?.[0] ?? null,
      }).toEqual({
        file,
        hit: null,
      });
    }
  });

  it('US-07.7 the recipient gains no other access: only its authority is read, and no grant, share or link is written', async () => {
    const issued = await controller.issue(issueDto(), req());
    await controller.update(issued.id, updateDto(), req());
    // The referral path touched only the learner lookup and the referral table.
    expect(
      [...delegates].filter((d) => !d.startsWith('$') && d !== 'then').sort(),
    ).toEqual(['clinical_referrals', 'students']);
    expect(raw.clinical_referrals.create).toHaveBeenCalledTimes(1);
    // The recipient is only asked about, never granted anything.
    for (const [input] of authority.recipientHasAuthority.mock.calls) {
      expect(input).toEqual({
        tenantId: TENANT,
        organizationId: SCHOOL,
        recipientRef: RECIPIENT,
      });
    }
    // Nothing dispatched carries a token, URL or access handle.
    for (const [projection] of dispatch.send.mock.calls) {
      expect(JSON.stringify(projection)).not.toMatch(
        /https?:|token|secret|signed|grant|access/i,
      );
    }
    // The referral routes are professional writes; there is no read route a recipient could use.
    const proto = ClinicalReferralController.prototype as unknown as Record<
      string,
      Function
    >;
    const methods = Object.getOwnPropertyNames(proto)
      .filter((name) => name !== 'constructor')
      .map((name) => Reflect.getMetadata(METHOD_METADATA, proto[name]))
      .filter((m) => m !== undefined);
    expect(methods.sort()).toEqual(
      [RequestMethod.POST, RequestMethod.PATCH].sort(),
    );
  });
});
