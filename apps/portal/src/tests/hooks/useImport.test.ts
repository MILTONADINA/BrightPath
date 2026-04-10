import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';

vi.mock('@/lib/api/students', () => ({
  importStudentsViaEdgeFunction: vi.fn().mockResolvedValue({ successful: 5, failed: 0 }),
  getCurrentUserContext: vi.fn().mockResolvedValue({ tenant_id: 't1' }),
}));

vi.mock('@/lib/api/grades', () => ({
  importGrades: vi.fn().mockResolvedValue({ successful: 3, failed: 0 }),
}));

vi.mock('papaparse', () => ({
  default: {
    parse: vi.fn().mockReturnValue({
      data: [
        { full_name: 'Amara Diallo', admission_number: 'ADM001', date_of_birth: '2010-01-01' },
      ],
      errors: [],
    }),
  },
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', school_id: 's1' },
    user: { id: 'u1' },
    tenantId: 't1',
    roles: [{ role: 'admin' }],
    hasRole: () => true,
  }),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

import { useImport } from '@/hooks/useImport';

describe('useImport', () => {
  it('returns importStudents, importGrades, and isImporting', () => {
    const { result } = renderHook(() => useImport());
    expect(result.current).toBeDefined();
    expect(typeof result.current.importStudents).toBe('function');
    expect(typeof result.current.importGrades).toBe('function');
    expect(typeof result.current.isImporting).toBe('boolean');
  });

  it('isImporting starts as false', () => {
    const { result } = renderHook(() => useImport());
    expect(result.current.isImporting).toBe(false);
  });
});
