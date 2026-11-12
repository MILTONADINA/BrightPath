import { readFileSync } from 'fs';
import { resolve } from 'path';
import { type ExecutionContext, HttpException } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import {
  activationBlocked,
  type ApplicabilityEntry,
  EMPLOYMENT_APPLICABILITY,
  EMPLOYMENT_OPERATION_REQUIREMENTS,
  EMPLOYMENT_REGISTER_ROWS,
  EMPLOYMENT_REQUIREMENT_IDS,
  GLOBAL_ACCEPTANCE_CRITERIA,
} from './employment-relationships-applicability';
import { EMPLOYMENT_OPERATIONS } from './employment-relationships.capabilities';
import {
  EMPLOYMENT_OPERATION_KEY,
  EmploymentAdmissionGuard,
} from '../../staff/employment-relationships-capability.guard';
import { EmploymentRelationshipsController } from '../../staff/employment-relationships.controller';
import { EmploymentRelationshipsBoundaryController } from '../../staff/employment-relationships-boundary.controller';
import { EmploymentRelationshipsLinkageController } from '../../staff/employment-relationships-linkage.controller';

const REGISTER_PATH = resolve(
  __dirname,
  '../../../../docs/product/PRODUCT_REQUIREMENT_REGISTER.csv',
);

const VOCABULARY = new Set<string>(Object.values(EMPLOYMENT_OPERATIONS));

function guardFor(operation: string | undefined, admitted: string[]) {
  const reflector = {
    get: jest.fn(() => (operation ? { operation, capability: 'hr.employment.create' } : undefined)),
  } as unknown as Reflector;
  const guard = new EmploymentAdmissionGuard(reflector);
  guard.admitted = new Set(admitted);
  const context = { getHandler: () => () => undefined } as unknown as ExecutionContext;
  return { guard, context };
}

/** Run a guard call and return the HTTP status and code it refused with. */
function refusal(fn: () => unknown): { status: number; code: unknown } {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(HttpException);
    const http = error as HttpException;
    const body = http.getResponse() as { code?: unknown };
    return { status: http.getStatus(), code: body.code };
  }
  throw new Error('expected the guard to refuse');
}

function allApplies(): ApplicabilityEntry[] {
  return EMPLOYMENT_APPLICABILITY.map((e) => ({ ...e, value: 'APPLIES' as const }));
}

function markedOperations(controller: new (...args: never[]) => unknown): string[] {
  const proto = controller.prototype as Record<string, unknown>;
  return Object.getOwnPropertyNames(proto)
    .filter((name) => name !== 'constructor')
    .map((name) => Reflect.getMetadata(EMPLOYMENT_OPERATION_KEY, proto[name] as object) as
      | { operation: string }
      | undefined)
    .filter((m): m is { operation: string } => m !== undefined)
    .map((m) => m.operation);
}

describe('FR-008 BP-GLOBAL-AC-013 employment applicability gate', () => {
  it('carries exactly one entry per global criterion for each of the five rows', () => {
    expect(GLOBAL_ACCEPTANCE_CRITERIA).toHaveLength(13);
    expect(EMPLOYMENT_APPLICABILITY).toHaveLength(13 * EMPLOYMENT_REQUIREMENT_IDS.length);
    for (const requirementId of EMPLOYMENT_REQUIREMENT_IDS) {
      for (const criterion of GLOBAL_ACCEPTANCE_CRITERIA) {
        const cells = EMPLOYMENT_APPLICABILITY.filter(
          (e) => e.requirementId === requirementId && e.criterion === criterion,
        );
        expect(cells).toHaveLength(1);
        expect(['APPLIES', 'NA', 'PENDING']).toContain(cells[0].value);
      }
    }
  });

  it('copies every cell from the register row, never a default', () => {
    const lines = readFileSync(REGISTER_PATH, 'utf8').split(/\r?\n/);
    const header = lines[0].split(',');
    const reqCol = header.indexOf('requirement_id');
    for (const requirementId of EMPLOYMENT_REQUIREMENT_IDS) {
      const lineNo = EMPLOYMENT_REGISTER_ROWS[requirementId];
      const cells = lines[lineNo - 1].split(',');
      expect(cells[reqCol]).toBe(requirementId);
      for (const criterion of GLOBAL_ACCEPTANCE_CRITERIA) {
        const col = header.indexOf(criterion.replace(/-/g, '_'));
        expect(col).toBeGreaterThan(-1);
        const entry = EMPLOYMENT_APPLICABILITY.find(
          (e) => e.requirementId === requirementId && e.criterion === criterion,
        );
        const registerValue = cells[col] === 'N/A' ? 'NA' : cells[col];
        expect(entry?.value).toBe(registerValue);
      }
    }
  });

  it('PENDING cells block every mapped operation, and the guard refuses with 404 even when a profile admits it', () => {
    for (const operation of VOCABULARY) {
      expect(activationBlocked(operation)).toBe(true);
      const { guard, context } = guardFor(operation, [operation]);
      expect(refusal(() => guard.canActivate(context))).toEqual({
        status: 404,
        code: 'RELEASE.OPERATION.DISABLED',
      });
    }
  });

  it('a single PENDING cell is enough to block; all APPLIES unblocks only a mapped operation', () => {
    const entries = allApplies();
    const tables = { entries, operationRequirements: EMPLOYMENT_OPERATION_REQUIREMENTS };
    expect(activationBlocked(EMPLOYMENT_OPERATIONS.VERSION, tables)).toBe(false);

    const oneCell = entries.map((e) =>
      e.requirementId === 'BP-EMPLOYMENT-TERMS-001' && e.criterion === 'BP-GLOBAL-AC-007'
        ? { ...e, value: 'PENDING' as const }
        : e,
    );
    expect(
      activationBlocked(EMPLOYMENT_OPERATIONS.VERSION, { entries: oneCell, operationRequirements: EMPLOYMENT_OPERATION_REQUIREMENTS }),
    ).toBe(true);

    const missing = entries.filter(
      (e) => !(e.requirementId === 'BP-EMPLOYMENT-TERMS-001' && e.criterion === 'BP-GLOBAL-AC-013'),
    );
    expect(
      activationBlocked(EMPLOYMENT_OPERATIONS.VERSION, { entries: missing, operationRequirements: EMPLOYMENT_OPERATION_REQUIREMENTS }),
    ).toBe(true);

    const duplicated = [...entries, { ...entries[0] }];
    const firstOwner = Object.entries(EMPLOYMENT_OPERATION_REQUIREMENTS).find(([, reqs]) =>
      reqs?.includes(entries[0].requirementId),
    );
    expect(firstOwner).toBeDefined();
    expect(
      activationBlocked(firstOwner![0], { entries: duplicated, operationRequirements: EMPLOYMENT_OPERATION_REQUIREMENTS }),
    ).toBe(true);
  });

  it('an unmapped operation is blocked, and the guard refuses it even when admitted and not otherwise blocked', () => {
    const tables = { entries: allApplies(), operationRequirements: EMPLOYMENT_OPERATION_REQUIREMENTS };
    expect(activationBlocked('employment.future.operation', tables)).toBe(true);
    expect(activationBlocked('toString', tables)).toBe(true);
    expect(
      activationBlocked(EMPLOYMENT_OPERATIONS.VERSION, { entries: allApplies(), operationRequirements: { [EMPLOYMENT_OPERATIONS.VERSION]: [] } }),
    ).toBe(true);

    const { guard, context } = guardFor('employment.future.operation', ['employment.future.operation']);
    expect(refusal(() => guard.canActivate(context))).toEqual({ status: 404, code: 'RELEASE.OPERATION.DISABLED' });
  });

  it('admits only when the profile admits it AND the applicability gate is clear', () => {
    const { guard, context } = guardFor(EMPLOYMENT_OPERATIONS.VERSION, [EMPLOYMENT_OPERATIONS.VERSION]);
    guard.blocked = (op) =>
      activationBlocked(op, { entries: allApplies(), operationRequirements: EMPLOYMENT_OPERATION_REQUIREMENTS });
    expect(guard.canActivate(context)).toBe(true);

    guard.admitted = new Set();
    expect(refusal(() => guard.canActivate(context))).toEqual({ status: 404, code: 'RELEASE.OPERATION.DISABLED' });

    const unmarked = guardFor(undefined, [EMPLOYMENT_OPERATIONS.VERSION]);
    unmarked.guard.blocked = () => false;
    expect(refusal(() => unmarked.guard.canActivate(unmarked.context))).toEqual({ status: 404, code: 'RELEASE.OPERATION.DISABLED' });
  });

  it('draws every operation id from the backend vocabulary', () => {
    for (const operation of Object.keys(EMPLOYMENT_OPERATION_REQUIREMENTS)) {
      expect(VOCABULARY.has(operation)).toBe(true);
    }
    for (const operation of VOCABULARY) {
      const reqs = EMPLOYMENT_OPERATION_REQUIREMENTS[operation as keyof typeof EMPLOYMENT_OPERATION_REQUIREMENTS];
      expect(reqs && reqs.length > 0).toBe(true);
      for (const r of reqs ?? []) expect(EMPLOYMENT_REQUIREMENT_IDS).toContain(r);
    }
    const marked = [
      ...markedOperations(EmploymentRelationshipsController),
      ...markedOperations(EmploymentRelationshipsBoundaryController),
      ...markedOperations(EmploymentRelationshipsLinkageController),
    ];
    expect(marked.length).toBeGreaterThan(0);
    for (const operation of marked) expect(VOCABULARY.has(operation)).toBe(true);
  });
});
