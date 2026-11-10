import { ForbiddenException } from '@nestjs/common';
import { Request } from 'express';
import { AuditService } from '../audit/audit.service';
import {
  auditClinicRead,
  clinicTenantOrThrow,
  learnerAuditRef,
} from './clinic-visits-controller.helper';

const STUDENT_ID = '2f1c9d4e-7a3b-4c5d-8e9f-0a1b2c3d4e5f';
const CLINICAL_KEYS = [
  'diagnosis',
  'treatment',
  'prescription',
  'complaint',
  'notes',
  'referred_to',
];

describe('clinic-visits controller helper (FR-012)', () => {
  const req = {
    user: { tenant_id: 'tenant-1', sub: 'actor-1' },
  } as unknown as Request;

  it('FR-012 audit facts for a student-history read carry no learner identifier', async () => {
    const logAwait = jest.fn().mockResolvedValue(undefined);
    const audit = { logAwait } as unknown as AuditService;

    await auditClinicRead(audit, req, 'student-history', STUDENT_ID);

    const fact = logAwait.mock.calls[0][0];
    const serialized = JSON.stringify(fact);
    expect(serialized).not.toContain(STUDENT_ID);
    expect(fact.resourceId).toBe(learnerAuditRef(STUDENT_ID));
    expect(fact.changes).toEqual({ scope: 'student-history' });
  });

  it('FR-012 audit facts carry no clinical content keys or values', async () => {
    const logAwait = jest.fn().mockResolvedValue(undefined);
    const audit = { logAwait } as unknown as AuditService;

    await auditClinicRead(audit, req, 'tenant-list');

    const serialized = JSON.stringify(logAwait.mock.calls[0][0]);
    for (const key of CLINICAL_KEYS) {
      expect(serialized).not.toContain(`"${key}"`);
    }
  });

  it('FR-012 learner audit reference is deterministic, one-way and not the raw id', () => {
    const ref = learnerAuditRef(STUDENT_ID);
    expect(ref).toMatch(/^[0-9a-f]{64}$/);
    expect(ref).toBe(learnerAuditRef(STUDENT_ID));
    expect(ref).not.toContain(STUDENT_ID);
  });

  it('FR-012 the missing-tenant denial message names no identifiers', () => {
    const anonymous = { user: {} } as unknown as Request;
    let caught: unknown;
    try {
      clinicTenantOrThrow(anonymous);
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(ForbiddenException);
    const body = JSON.stringify((caught as ForbiddenException).getResponse());
    expect(body).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-/i);
    expect(body).not.toMatch(/diagnosis|prescription|treatment|student/i);
  });
});
