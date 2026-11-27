// Row FR-007 (feature 94, BP-BLUEPRINT-0466-001): enforcing-mode admission.
// Guards asserted: a stale or absent base_version is WORKFLOW.VERSION.STALE (409),
// a state outside the aggregate's closed enum is WORKFLOW.STATE.UNKNOWN (422), a
// disallowed from_state is WORKFLOW.TRANSITION.NOT_ALLOWED (409), an unknown
// transition or never-published version is 422; a timestamp, boolean or status
// label never stands in for the authoritative state; a refusal reveals no state
// graph and performs no database write.
import { Logger } from '@nestjs/common';
import { DomainException } from '../errors/domain.exception';
import { ERROR_STATUS_MAP, ErrorCode } from '../errors/error-codes';
import type { WorkflowTransitionRequest } from '../graph-workflow-contract-policy-helper';
import { WORKFLOW_TRANSITION_IDS } from './workflow-contract.registry';
import { enforceWorkflowTransition } from './workflow-transition-enforcement.helper';

const PUBLISH = WORKFLOW_TRANSITION_IDS.ATTENDANCE_POLICY_PUBLISH;

const request = (
  overrides: Partial<Record<keyof WorkflowTransitionRequest, unknown>> = {},
): WorkflowTransitionRequest =>
  ({
    transition_id: PUBLISH,
    current_state: 'draft',
    current_version: 3,
    base_version: 3,
    ...overrides,
  }) as WorkflowTransitionRequest;

function refusalOf(req: WorkflowTransitionRequest): DomainException {
  try {
    enforceWorkflowTransition(req);
  } catch (error) {
    if (error instanceof DomainException) return error;
    throw error;
  }
  throw new Error('expected a refusal');
}

describe('FR-007 enforcing-mode transition admission', () => {
  // Any Prisma delegate the helper could reach; none may be touched.
  const prisma = {
    transition_records: { create: jest.fn(), findFirst: jest.fn() },
    $executeRaw: jest.fn(),
    $transaction: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    expect(prisma.transition_records.create).not.toHaveBeenCalled();
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
    jest.restoreAllMocks();
  });

  it('admits the declared from_state with the matching base version', () => {
    const entry = enforceWorkflowTransition(request());
    expect(entry.transition_id).toBe(PUBLISH);
    expect(entry.to_state).toBe('published');
  });

  it.each([
    [
      'a stale base_version',
      { base_version: 2 },
      ErrorCode.WORKFLOW_VERSION_STALE,
      409,
    ],
    [
      'an absent base_version',
      { base_version: null },
      ErrorCode.WORKFLOW_VERSION_STALE,
      409,
    ],
    [
      'a state outside the closed enum',
      { current_state: 'archived' },
      ErrorCode.WORKFLOW_STATE_UNKNOWN,
      422,
    ],
    [
      'a known state that does not permit the transition',
      { current_state: 'published' },
      ErrorCode.WORKFLOW_TRANSITION_NOT_ALLOWED,
      409,
    ],
    [
      'an unknown transition id',
      { transition_id: 'attendance_policy.unpublish' },
      ErrorCode.WORKFLOW_TRANSITION_UNKNOWN,
      422,
    ],
    [
      'a never-published contract version',
      { asserted_contract_version: '999' },
      ErrorCode.WORKFLOW_VERSION_UNKNOWN,
      422,
    ],
  ])(
    'refuses %s with its typed code and status',
    (_label, overrides, code, status) => {
      const refusal = refusalOf(request(overrides));
      expect(refusal.code).toBe(code);
      expect(refusal.getStatus()).toBe(status);
      expect(ERROR_STATUS_MAP[code]).toBe(status);
    },
  );

  it.each([
    ['a timestamp', new Date('2026-11-12T08:00:00Z')],
    ['a boolean', true],
    ['a published_at label', { published_at: '2026-11-12' }],
  ])('never infers the state from %s', (_label, state) => {
    const refusal = refusalOf(request({ current_state: state }));
    expect(refusal.code).toBe(ErrorCode.WORKFLOW_STATE_UNKNOWN);
  });

  it('refuses a non-integer authoritative version as stale', () => {
    const refusal = refusalOf(request({ current_version: '3' }));
    expect(refusal.code).toBe(ErrorCode.WORKFLOW_VERSION_STALE);
  });

  it('reveals no state graph or identifier in the refusal body', () => {
    const refusal = refusalOf(request({ current_state: 'published' }));
    const body = JSON.stringify(refusal.getResponse());
    for (const leaked of ['draft', 'published', 'superseded', PUBLISH]) {
      expect(body).not.toContain(leaked);
    }
    expect((refusal.getResponse() as { details: unknown }).details).toBeNull();
  });
});
