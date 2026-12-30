import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  assertIdentityCapability,
  rolesGrantIdentityCapability,
  IDENTITY_CAPABILITIES,
} from '../common/capabilities/identity.capabilities';
import { IdentityAccountController } from './identity-account.controller';
import { IdentityAccountService } from './identity-account.service';
import {
  ACCOUNT_STATUSES,
  isAllowedStatusEdge,
  isSelfReactivationForbidden,
  parseAccountStatus,
} from './identity-account-status.rules';
import {
  IDENTITY_REQUIREMENT_APPLICABILITY,
  isRequirementAdmitted,
} from './identity-requirement-gate';
import {
  IdentityAccountStatusTransitionDto,
  IdentityAuthorityTransitionDto,
} from './dto/identity-account.dto';
import {
  L_A,
  USER,
  asGuardian,
  establish,
  kept,
  store,
} from './identity-relationship-store.spec-helper';

/**
 * Feature 21 row proofs (w15): explicit account status transitions (US-21.5 /
 * FR-016) and the minor-to-adult authority transition (US-21.7 / FR-013).
 *
 * Both transition tables are OPEN in the spec's Blueprint Reconciliation
 * (`DECISION::BP-ACCOUNT-STATUS-001` = allowed-edge table and appeal path;
 * `DECISION::BP-ACCOUNT-AGE-TRANSITION-001` = the jurisdiction's age of adult
 * authority and transition rules), and OWNER-IDENTITY-001 turns both
 * ceremonies off for release 1. The rows therefore stay NOT_PROVEN: no edge,
 * notice, appeal or reactivation outcome can be prescribed until those
 * decisions exist, so the proof asserts the deny-by-default behaviour that IS
 * decided - every transition is refused before any read, the status vocabulary
 * and refusals are closed, and no authority or history is touched.
 */

const PRINCIPAL = '0c5a0000-0000-4000-8000-0000000000a1';
const SESSION = '0c5a0000-0000-4000-8000-0000000000a2';
const TENANT = '0c5a0000-0000-4000-8000-0000000000a3';

const request = (over: Record<string, unknown> = {}) =>
  ({
    user: { sub: PRINCIPAL, tenant_id: TENANT, sessionId: SESSION },
    authorizedRoles: ['admin', 'principal', 'platform_operator'],
    organizationScope: { tenantWide: true, organizationIds: [] },
    ...over,
  }) as never;

/** Any database handle the operation must never touch. */
const untouchedDb = () =>
  new Proxy(
    {},
    {
      get: (_target, name) => {
        throw new Error(`database touched: ${String(name)}`);
      },
    },
  ) as never;

async function refusal(run: () => unknown): Promise<string> {
  try {
    await Promise.resolve().then(run);
  } catch (error) {
    const e = error as DomainException;
    expect(e).toBeInstanceOf(DomainException);
    expect(e.code).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
    return `${e.getStatus()} ${JSON.stringify(e.getResponse())}`;
  }
  throw new Error('expected the disabled-operation refusal');
}

const uuid = (tail: string) =>
  `0c5a0000-0000-4000-8000-${tail.padStart(12, '0')}`;

describe('BP-ACCOUNT-STATUS-001 US-21.5 NOT_PROVEN (DECISION::BP-ACCOUNT-STATUS-001 allowed-edge table and appeal path are undecided; only the fail-closed refusal is asserted) explicit account status transitions stay closed until the edge table is decided', () => {
  it('BP-ACCOUNT-STATUS-001 US-21.5 NOT_PROVEN (DECISION::BP-ACCOUNT-STATUS-001 allowed-edge table and appeal path are undecided): the six states admit no edge at all, so every transition is refused before any read with one non-leaking answer and history is untouched', async () => {
    // The decided vocabulary: exactly the six states FR-016 names.
    expect([...ACCOUNT_STATUSES]).toEqual([
      'pending',
      'active',
      'restricted',
      'compromised',
      'suspended',
      'closed',
    ]);
    // Deny-by-default: no edge exists, so no allowed-edge, session/device,
    // notice, appeal, staff-exit or reactivation outcome is invented.
    const allowed = ACCOUNT_STATUSES.flatMap((from) =>
      ACCOUNT_STATUSES.filter((to) => isAllowedStatusEdge(from, to)),
    );
    expect(allowed).toEqual([]);

    // The real service refuses every requested edge before reading a profile.
    const svc = new IdentityAccountService(untouchedDb());
    const answers: string[] = [];
    for (const to of ACCOUNT_STATUSES) {
      answers.push(
        await refusal(() =>
          svc.transitionStatus(request(), PRINCIPAL, {
            intent_id: uuid('1'),
            to_status: to,
            reason_code: 'staff_exit',
          }),
        ),
      );
    }
    // A caller with no role labels and a missing tenant claim get the same
    // single answer: no role label, tenant claim or target state changes it.
    answers.push(
      await refusal(() =>
        svc.transitionStatus(request({ authorizedRoles: [] }), PRINCIPAL, {
          intent_id: uuid('2'),
          to_status: 'suspended',
          reason_code: 'staff_exit',
        }),
      ),
    );
    answers.push(
      await refusal(() =>
        svc.transitionStatus(
          request({ user: { sub: PRINCIPAL, sessionId: SESSION } }),
          PRINCIPAL,
          {
            intent_id: uuid('3'),
            to_status: 'closed',
            reason_code: 'staff_exit',
          },
        ),
      ),
    );
    expect(new Set(answers).size).toBe(1);
    expect(answers[0]).toContain(ErrorCode.RELEASE_OPERATION_DISABLED);
    // The refusal names no state, principal, tenant or reason code.
    expect(answers[0]).not.toMatch(
      /pending|active|restricted|suspended|closed/i,
    );
    expect(answers[0]).not.toContain(PRINCIPAL);
    expect(answers[0]).not.toContain(TENANT);

    // The one safeguard the spec fixes independently of the open table holds.
    for (const from of ['restricted', 'compromised'] as const) {
      expect(isSelfReactivationForbidden(true, from, 'active')).toBe(true);
      expect(isSelfReactivationForbidden(false, from, 'active')).toBe(false);
    }
  });
});

describe('BP-ACCOUNT-STATUS-001 FR-016 NOT_PROVEN (DECISION::BP-ACCOUNT-STATUS-001 allowed-edge table and appeal path are undecided; only the fail-closed refusal is asserted) one explicit account transition with a closed contract', () => {
  it('BP-ACCOUNT-STATUS-001 FR-016 NOT_PROVEN (DECISION::BP-ACCOUNT-STATUS-001 allowed-edge table and appeal path are undecided): the routed operation refuses every target state, its contract is closed, and an unknown legacy status is never guessed into a state', async () => {
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      exceptionFactory: (errors) => new BadRequestException(errors),
    });
    const body = {
      intent_id: uuid('4'),
      to_status: 'suspended',
      reason_code: 'staff_exit',
    };

    // The transition is refused for every target state and every honest caller.
    const svc = new IdentityAccountService(untouchedDb());
    const controller = new IdentityAccountController(svc);
    const answers = new Set<string>();
    for (const to of ACCOUNT_STATUSES) {
      answers.add(
        await refusal(() =>
          controller.transitionStatus(
            PRINCIPAL,
            { ...body, to_status: to } as never,
            request(),
          ),
        ),
      );
    }
    answers.add(
      await refusal(() =>
        controller.transitionStatus(
          PRINCIPAL,
          body as never,
          request({ authorizedRoles: [] }),
        ),
      ),
    );
    expect(answers.size).toBe(1);

    // Closed vocabulary: a state outside the six is rejected before any effect.
    await expect(
      pipe.transform(
        { ...body, to_status: 'archived' },
        { type: 'body', metatype: IdentityAccountStatusTransitionDto },
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    // Closed reason code: no free text can become the recorded reason.
    await expect(
      pipe.transform(
        { ...body, reason_code: 'Parent was rude in the corridor' },
        { type: 'body', metatype: IdentityAccountStatusTransitionDto },
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    // The intent identifier is the idempotency contract, never a free string.
    await expect(
      pipe.transform(
        { ...body, intent_id: 'not-a-uuid' },
        { type: 'body', metatype: IdentityAccountStatusTransitionDto },
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    // A caller-supplied status for someone else's tenant is not a field at all.
    await expect(
      pipe.transform(
        { ...body, tenant_id: TENANT },
        { type: 'body', metatype: IdentityAccountStatusTransitionDto },
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    // A fully valid body still reaches only the closed gate.
    await expect(
      pipe.transform(body, {
        type: 'body',
        metatype: IdentityAccountStatusTransitionDto,
      }),
    ).resolves.toBeInstanceOf(IdentityAccountStatusTransitionDto);

    // Legacy profile statuses are read exactly or not at all - 'disabled' or
    // 'archived' is never silently mapped onto a decided state.
    expect(parseAccountStatus('active')).toBe('active');
    const unknownStatuses: Array<string | null | undefined> = [
      'archived',
      'disabled',
      'Active',
      '',
      null,
      undefined,
    ];
    for (const status of unknownStatuses) {
      expect(parseAccountStatus(status)).toBeNull();
    }

    // The capability exists but no role holds it: OWNER-GRANT-001 is undecided,
    // so a role label can never create the authority to move a status.
    expect([...IDENTITY_CAPABILITIES]).toContain('account.status.transition');
    for (const roles of [['admin'], ['principal'], ['platform_operator'], []]) {
      expect(
        rolesGrantIdentityCapability(roles, 'account.status.transition'),
      ).toBe(false);
    }
    expect(() =>
      assertIdentityCapability(['admin'], 'account.status.transition'),
    ).toThrow();
  });
});

describe('BP-ACCOUNT-AGE-TRANSITION-001 US-21.7 NOT_PROVEN (DECISION::BP-ACCOUNT-AGE-TRANSITION-001 jurisdiction age of adult authority and transition rules are undecided; only the fail-closed refusal is asserted) minor-to-adult authority at an effective time is not decided', () => {
  it('BP-ACCOUNT-AGE-TRANSITION-001 US-21.7 NOT_PROVEN (DECISION::BP-ACCOUNT-AGE-TRANSITION-001 jurisdiction age of adult authority and transition rules are undecided): the transition is refused before any read and leaves neither guardian authority nor learner history changed', async () => {
    // A learner with an established guardian relationship: the refused
    // transition must not narrow it, end it, or replace it with adult authority.
    const s = store();
    await establish(s, L_A, 'guardian', asGuardian);
    const before = structuredClone(s.data);
    expect(s.data.learner_relationships).toHaveLength(1);
    const versionsBefore = s.data.learner_relationship_versions.length;
    const outboxBefore = s.data.learner_relationship_outbox.length;
    const auditBefore = s.data.audit_logs.length;

    const svc = new IdentityAccountService(s.prisma as never);
    const answers: string[] = [];
    for (const roles of [['admin'], ['principal'], ['platform_operator'], []]) {
      answers.push(
        await refusal(() =>
          svc.authorityTransition(request({ authorizedRoles: roles }), L_A, {
            intent_id: uuid('5'),
            effective_at: '2026-11-10T00:00:00.000Z',
            jurisdiction_ref: 'jurisdiction:ke',
          }),
        ),
      );
    }
    expect(new Set(answers).size).toBe(1);

    // Nothing was written, deleted or superseded, and the guardian can still
    // read the learner exactly as before the attempt.
    expect(s.data).toEqual(before);
    expect(s.data.learner_relationship_versions).toHaveLength(versionsBefore);
    expect(s.data.learner_relationship_outbox).toHaveLength(outboxBefore);
    expect(s.data.audit_logs).toHaveLength(auditBefore);
    expect(await kept(s, USER, [L_A], 'learner_summary')).toEqual([L_A]);

    // The operation is refused for a target that is not in the caller's live
    // set too, and the answer does not reveal which learners exist.
    const unknown = await refusal(() =>
      new IdentityAccountService(untouchedDb()).authorityTransition(
        request(),
        uuid('6'),
        {
          intent_id: uuid('7'),
          effective_at: '2026-11-10T00:00:00.000Z',
          jurisdiction_ref: 'jurisdiction:ke',
        },
      ),
    );
    expect(unknown).toBe(answers[0]);

    // The contract has no method or hook that could name a guardian, a new
    // authority holder or an outcome.
    expect(
      Object.getOwnPropertyNames(IdentityAuthorityTransitionDto.prototype),
    ).toEqual(['constructor']);
  });
});

describe('BP-ACCOUNT-AGE-TRANSITION-001 FR-013 NOT_PROVEN (DECISION::BP-ACCOUNT-AGE-TRANSITION-001 jurisdiction age of adult authority and transition rules are undecided; only the fail-closed refusal is asserted) the age transition needs its own capability and a closed contract', () => {
  it('BP-ACCOUNT-AGE-TRANSITION-001 FR-013 NOT_PROVEN (DECISION::BP-ACCOUNT-AGE-TRANSITION-001 jurisdiction age of adult authority and transition rules are undecided): the routed operation is refused for every role, an ungranted capability could never authorise it, and the contract accepts only an effective instant and an opaque jurisdiction reference', async () => {
    const svc = new IdentityAccountService(untouchedDb());
    const controller = new IdentityAccountController(svc);
    const body = {
      intent_id: uuid('8'),
      effective_at: '2026-11-10T00:00:00.000Z',
      jurisdiction_ref: 'jurisdiction:ke',
    };
    const answers = new Set<string>();
    for (const roles of [['admin'], ['principal'], ['platform_operator'], []]) {
      answers.add(
        await refusal(() =>
          controller.authorityTransition(
            L_A,
            body as never,
            request({ authorizedRoles: roles }),
          ),
        ),
      );
    }
    expect(answers.size).toBe(1);

    // Its own capability, never a role label or a wildcard.
    expect([...IDENTITY_CAPABILITIES]).toContain(
      'identity.authority.transition',
    );
    for (const roles of [['admin'], ['principal'], ['platform_operator'], []]) {
      expect(
        rolesGrantIdentityCapability(roles, 'identity.authority.transition'),
      ).toBe(false);
    }
    expect(() =>
      assertIdentityCapability(['admin'], 'identity.authority.transition'),
    ).toThrow();

    // Closed contract: a non-ISO instant, a free-text jurisdiction reference
    // and any extra field (a client-chosen guardian or outcome) are rejected.
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      exceptionFactory: (errors) => new BadRequestException(errors),
    });
    const accepts = (payload: Record<string, unknown>) =>
      pipe.transform(payload, {
        type: 'body',
        metatype: IdentityAuthorityTransitionDto,
      });
    for (const bad of [
      { ...body, effective_at: 'next term' },
      { ...body, effective_at: '2026-02-30T00:00:00.000Z' },
      { ...body, jurisdiction_ref: 'Kenya, once they turn 18' },
      { ...body, guardian_authority: 'ends' } as Record<string, unknown>,
    ]) {
      await expect(accepts(bad)).rejects.toBeInstanceOf(BadRequestException);
    }
    await expect(accepts(body)).resolves.toBeInstanceOf(
      IdentityAuthorityTransitionDto,
    );

    // No signed profile names this row, so no release path exists either.
    expect(
      IDENTITY_REQUIREMENT_APPLICABILITY['BP-ACCOUNT-AGE-TRANSITION-001']
        .position,
    ).toBe('LIST_C_DISABLED');
    expect(isRequirementAdmitted('BP-ACCOUNT-AGE-TRANSITION-001')).toBe(false);
  });
});
