import { HttpException } from '@nestjs/common';
import { ErrorCode, ERROR_STATUS_MAP, DomainException } from './index';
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
