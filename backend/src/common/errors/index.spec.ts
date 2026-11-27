import { HttpException } from '@nestjs/common';
import {
  ErrorCode,
  ERROR_STATUS_MAP,
  DomainException,
  UX_NEXT_ACTIONS,
  UX_NEXT_ACTION_COPY_EN,
  UX_USER_KEY_SHAPE,
  errorProjectionTable,
  isRegisteredErrorCode,
  nextActionCopy,
  projectErrorCode,
} from './index';
import {
  isBlameFree,
  validateAddressLines,
  validateFamilyLabel,
  validateNameParts,
  validatePersonName,
} from '../ux/ux-plain-content.helper';
import { PRE_AUTH_CEREMONY_NEUTRAL_ERROR } from '../ux/ux-error-recovery.helper';
import { decideWorkflowBinding } from '../graph-workflow-contract-policy-helper';
import { buildWorkflowTransitionContract } from '../workflow-contract/workflow-contract.builder';
import { workflowContractWithout } from '../workflow-contract/workflow-contract.derive';
import {
  PUBLISHED_WORKFLOW_CONTRACT,
  WORKFLOW_PUBLISHED_CONTRACT_VERSIONS,
  WORKFLOW_TRANSITION_IDS,
} from '../workflow-contract/workflow-contract.registry';

describe('common/errors barrel exports', () => {
  describe('ErrorCode enum', () => {
    it('should export ErrorCode with expected values', () => {
      expect(ErrorCode).toBeDefined();
      expect(ErrorCode.AUTH_TOKEN_EXPIRED).toBe('AUTH.TOKEN.EXPIRED');
      expect(ErrorCode.STUDENT_NOT_FOUND).toBe('STUDENT.NOT_FOUND');
      expect(ErrorCode.PAYMENT_DUPLICATE).toBe('PAYMENT.DUPLICATE');
      expect(ErrorCode.INTERNAL_ERROR).toBe('INTERNAL.ERROR');
    });
  });

  describe('ERROR_STATUS_MAP', () => {
    it('should map every ErrorCode to an HTTP status', () => {
      const allCodes = Object.values(ErrorCode);
      expect(allCodes.length).toBeGreaterThan(0);
      for (const code of allCodes) {
        expect(ERROR_STATUS_MAP[code]).toBeDefined();
        expect(typeof ERROR_STATUS_MAP[code]).toBe('number');
      }
    });

    it('should map auth errors to 401/403', () => {
      expect(ERROR_STATUS_MAP[ErrorCode.AUTH_TOKEN_EXPIRED]).toBe(401);
      expect(ERROR_STATUS_MAP[ErrorCode.AUTH_ROLE_INSUFFICIENT]).toBe(403);
      expect(ERROR_STATUS_MAP[ErrorCode.SYNC_USER_CONTEXT_MISMATCH]).toBe(403);
      expect(ERROR_STATUS_MAP[ErrorCode.SYNC_TENANT_CONTEXT_MISMATCH]).toBe(
        403,
      );
    });

    it('should map not-found errors to 404', () => {
      expect(ERROR_STATUS_MAP[ErrorCode.STUDENT_NOT_FOUND]).toBe(404);
      expect(ERROR_STATUS_MAP[ErrorCode.RESOURCE_NOT_FOUND]).toBe(404);
    });

    it('should map conflict errors to 409', () => {
      expect(ERROR_STATUS_MAP[ErrorCode.STUDENT_ALREADY_EXISTS]).toBe(409);
      expect(ERROR_STATUS_MAP[ErrorCode.PAYMENT_DUPLICATE]).toBe(409);
    });

    it('should map rate limiting to 429', () => {
      expect(ERROR_STATUS_MAP[ErrorCode.AUTH_RATE_LIMITED]).toBe(429);
      expect(ERROR_STATUS_MAP[ErrorCode.SYNC_QUEUE_FULL]).toBe(429);
    });
  });

  describe('DomainException', () => {
    it('should extend HttpException', () => {
      const err = new DomainException(
        ErrorCode.STUDENT_NOT_FOUND,
        'Student not found',
      );
      expect(err).toBeInstanceOf(HttpException);
    });

    it('should use status from ERROR_STATUS_MAP', () => {
      const err = new DomainException(
        ErrorCode.STUDENT_NOT_FOUND,
        'Student not found',
      );
      expect(err.getStatus()).toBe(404);
    });

    it('should expose code and details', () => {
      const details = { studentId: 'abc' };
      const err = new DomainException(
        ErrorCode.GRADE_LOCKED,
        'Grade is locked',
        details,
      );

      expect(err.code).toBe(ErrorCode.GRADE_LOCKED);
      expect(err.details).toEqual(details);
      expect(err.getStatus()).toBe(403);
    });

    it('should set details to null when not provided', () => {
      const err = new DomainException(
        ErrorCode.INTERNAL_ERROR,
        'Something went wrong',
      );

      const response = err.getResponse() as Record<string, unknown>;
      expect(response.details).toBeNull();
    });

    it('should include code and message in response body', () => {
      const err = new DomainException(
        ErrorCode.PAYMENT_GATEWAY_ERROR,
        'Gateway timeout',
      );

      const response = err.getResponse() as Record<string, unknown>;
      expect(response.code).toBe('PAYMENT.GATEWAY_ERROR');
      expect(response.message).toBe('Gateway timeout');
    });

    it('should default to 500 for unmapped codes', () => {
      // Force an unmapped scenario by casting
      const err = new DomainException(
        'UNKNOWN.CODE' as ErrorCode,
        'Unknown error',
      );
      expect(err.getStatus()).toBe(500);
    });
  });
});

// Feature 40 D4 anchor, rows FR-016, FR-009, US-40.3 (BP-UX-PLAIN-CONTENT-001): server-supplied facet only; the UI
// half of the criterion is carried by the D3 Playwright/Vitest/Dart cases.
describe('BPA-UX-ACCESSIBILITY D4', () => {
  it('BP-UX-PLAIN-CONTENT-AC-001: single-part names, non-Western addresses and family labels valid; errors blame-free; no unsupported safety facts', () => {
    const table = errorProjectionTable();
    // Every registered code is projected; none is left without a key/action.
    expect(table.map((p) => p.code).sort()).toEqual(
      (Object.values(ErrorCode) as string[]).sort(),
    );
    const keys = new Set<string>();
    for (const p of table) {
      // A typed i18n key, never prose and never a value placeholder.
      expect(p.user_key).toMatch(UX_USER_KEY_SHAPE);
      expect(p.user_key).not.toMatch(/[{}$%<>\s]/);
      expect(keys.has(p.user_key)).toBe(false);
      keys.add(p.user_key);
      expect(p.http_status).toBe(ERROR_STATUS_MAP[p.code]);
      expect(UX_NEXT_ACTIONS).toContain(p.next_action);
      expect(isRegisteredErrorCode(p.code)).toBe(true);
    }
    expect(isRegisteredErrorCode('NOT.A.CODE')).toBe(false);

    // Every next action has plain-language, blame-free English copy that
    // names what to do, asks for no Western-only name or address part, holds
    // no value placeholder and states no safety fact it cannot support.
    expect(Object.keys(UX_NEXT_ACTION_COPY_EN).sort()).toEqual(
      [...UX_NEXT_ACTIONS].sort(),
    );
    const copies = [
      ...UX_NEXT_ACTIONS.map((a) => nextActionCopy(a)),
      PRE_AUTH_CEREMONY_NEUTRAL_ERROR.message,
    ];
    for (const copy of copies) {
      expect(copy.trim().length).toBeGreaterThan(0);
      expect(copy.length).toBeLessThanOrEqual(160);
      expect(isBlameFree(copy)).toBe(true);
      expect(copy).not.toMatch(
        /\b(invalid|illegal|wrong|error code|exception|stack)\b/i,
      );
      expect(copy).not.toMatch(
        /\b(surname|last name|family name|post ?code|zip)\b/i,
      );
      expect(copy).not.toMatch(/[{}$%]|\bnull\b|\bundefined\b/);
      expect(copy).not.toMatch(
        /\b(is|are) (safe|unharmed|fine)\b|\ball clear\b/i,
      );
    }
    // The pre-auth copy says nothing about whether an account exists.
    expect(PRE_AUTH_CEREMONY_NEUTRAL_ERROR.message).not.toMatch(
      /\b(no account|not found|not registered|does not exist|unknown (user|email))\b/i,
    );

    // The unknown-outcome projection keeps the reconcile path in plain words.
    const reconcile = projectErrorCode(ErrorCode.UX_RECONCILE_REQUIRED);
    expect(reconcile.next_action).toBe('CHECK_STATUS');
    expect(nextActionCopy(reconcile.next_action)).toMatch(/check the status/i);

    // The records those errors talk about stay valid in their own shape.
    expect(validatePersonName('Sukarno')).toEqual({ ok: true });
    expect(
      validateNameParts({ given_name: 'Nomvula', family_name: null }),
    ).toEqual({ ok: true });
    expect(
      validateNameParts({ given_name: null, family_name: 'Abebe' }),
    ).toEqual({ ok: true });
    expect(validatePersonName('አበበ ቢቂላ')).toEqual({ ok: true });
    expect(validatePersonName('فاطمة الزهراء')).toEqual({ ok: true });
    expect(
      validateAddressLines([
        'Plot 12, behind the Anglican church',
        'Kibera, Nairobi',
      ]),
    ).toEqual({ ok: true });
    expect(validateAddressLines(['Near the market, Mbale'])).toEqual({
      ok: true,
    });
    for (const label of [
      'Grandmother',
      "Aunt (mother's sister)",
      'Guardian',
      'Older brother',
    ]) {
      expect(validateFamilyLabel(label)).toEqual({ ok: true });
    }
  });
});

describe('error code registry', () => {
  it('BP-BLUEPRINT-0465-AC-001 answers a transition removed from the contract with WORKFLOW.TRANSITION.UNKNOWN', () => {
    const id = WORKFLOW_TRANSITION_IDS.ATTENDANCE_POLICY_PUBLISH;
    const removed = workflowContractWithout(
      PUBLISHED_WORKFLOW_CONTRACT,
      id,
      buildWorkflowTransitionContract,
    );
    const decision = decideWorkflowBinding(
      removed,
      WORKFLOW_PUBLISHED_CONTRACT_VERSIONS,
      id,
    );
    expect(decision).toMatchObject({
      ok: false,
      code: ErrorCode.WORKFLOW_TRANSITION_UNKNOWN,
    });
    expect(ErrorCode.WORKFLOW_TRANSITION_UNKNOWN).toBe(
      'WORKFLOW.TRANSITION.UNKNOWN',
    );
    expect(ERROR_STATUS_MAP[ErrorCode.WORKFLOW_TRANSITION_UNKNOWN]).toBe(422);
  });

  it('FR-007 every WORKFLOW.* code has exactly the status the spec assigns', () => {
    const expected: Record<string, number> = {
      'WORKFLOW.TRANSITION.UNKNOWN': 422,
      'WORKFLOW.STATE.UNKNOWN': 422,
      'WORKFLOW.VERSION.UNKNOWN': 422,
      'WORKFLOW.VERSION.STALE': 409,
      'WORKFLOW.TRANSITION.NOT_ALLOWED': 409,
    };
    const workflowCodes = Object.values(ErrorCode).filter((code) =>
      code.startsWith('WORKFLOW.'),
    );
    expect([...workflowCodes].sort()).toEqual(Object.keys(expected).sort());
    for (const code of workflowCodes)
      expect(ERROR_STATUS_MAP[code]).toBe(expected[code]);
  });
});
