/**
 * Tests for database query utilities
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/config', () => ({
  getConfig: vi.fn().mockReturnValue({
    database: { queryLimit: 100 },
    pagination: { maxPageSize: 100 },
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), info: vi.fn() },
}));

import {
  STUDENT_COLUMNS,
  PROFILE_COLUMNS,
  INVOICE_COLUMNS,
  PAYMENT_COLUMNS,
  GRADE_COLUMNS,
  ASSESSMENT_COLUMNS,
  ATTENDANCE_COLUMNS,
  FEE_PROFILE_COLUMNS,
  SELECT_STUDENT_WITH_PROFILE,
  SELECT_INVOICE_WITH_STUDENT,
  SELECT_INVOICE_WITH_ITEMS,
  SELECT_GRADE_WITH_DETAILS,
  COLUMN_SELECTIONS,
  applyQueryLimit,
  applyPagination,
  applyOrdering,
  buildSafeQuery,
} from '@/lib/query-utils';

// Helper to create a chainable mock query
function makeMockQuery() {
  const query = {
    limit: vi.fn(),
    range: vi.fn(),
    order: vi.fn(),
  };
  query.limit.mockReturnValue(query);
  query.range.mockReturnValue(query);
  query.order.mockReturnValue(query);
  return query;
}

describe('Column definition constants', () => {
  describe('STUDENT_COLUMNS', () => {
    it('includes id and profile_id', () => {
      expect(STUDENT_COLUMNS).toContain('id');
      expect(STUDENT_COLUMNS).toContain('profile_id');
    });

    it('includes admission_number', () => {
      expect(STUDENT_COLUMNS).toContain('admission_number');
    });

    it('includes created_at and updated_at', () => {
      expect(STUDENT_COLUMNS).toContain('created_at');
      expect(STUDENT_COLUMNS).toContain('updated_at');
    });
  });

  describe('PROFILE_COLUMNS', () => {
    it('includes tenant_id and school_id for scoping', () => {
      expect(PROFILE_COLUMNS).toContain('tenant_id');
      expect(PROFILE_COLUMNS).toContain('school_id');
    });

    it('includes full_name and email', () => {
      expect(PROFILE_COLUMNS).toContain('full_name');
      expect(PROFILE_COLUMNS).toContain('email');
    });
  });

  describe('INVOICE_COLUMNS', () => {
    it('includes invoice_number, total_amount, status', () => {
      expect(INVOICE_COLUMNS).toContain('invoice_number');
      expect(INVOICE_COLUMNS).toContain('total_amount');
      expect(INVOICE_COLUMNS).toContain('status');
    });

    it('includes due_date', () => {
      expect(INVOICE_COLUMNS).toContain('due_date');
    });
  });

  describe('PAYMENT_COLUMNS', () => {
    it('includes amount, method, provider', () => {
      expect(PAYMENT_COLUMNS).toContain('amount');
      expect(PAYMENT_COLUMNS).toContain('method');
      expect(PAYMENT_COLUMNS).toContain('provider');
    });

    it('includes transaction_ref for reconciliation', () => {
      expect(PAYMENT_COLUMNS).toContain('transaction_ref');
    });

    it('includes phone_number for mobile money', () => {
      expect(PAYMENT_COLUMNS).toContain('phone_number');
    });
  });

  describe('GRADE_COLUMNS', () => {
    it('includes student_id, assessment_id, score', () => {
      expect(GRADE_COLUMNS).toContain('student_id');
      expect(GRADE_COLUMNS).toContain('assessment_id');
      expect(GRADE_COLUMNS).toContain('score');
    });

    it('includes verification fields', () => {
      expect(GRADE_COLUMNS).toContain('verified_by');
      expect(GRADE_COLUMNS).toContain('verified_at');
    });
  });

  describe('ASSESSMENT_COLUMNS', () => {
    it('includes workflow_status', () => {
      expect(ASSESSMENT_COLUMNS).toContain('workflow_status');
    });

    it('includes hod and exam verification fields', () => {
      expect(ASSESSMENT_COLUMNS).toContain('hod_verified_at');
      expect(ASSESSMENT_COLUMNS).toContain('exam_verified_at');
    });
  });

  describe('ATTENDANCE_COLUMNS', () => {
    it('includes session_id, student_id, status', () => {
      expect(ATTENDANCE_COLUMNS).toContain('session_id');
      expect(ATTENDANCE_COLUMNS).toContain('student_id');
      expect(ATTENDANCE_COLUMNS).toContain('status');
    });
  });

  describe('FEE_PROFILE_COLUMNS', () => {
    it('includes tenant_id and school_id', () => {
      expect(FEE_PROFILE_COLUMNS).toContain('tenant_id');
      expect(FEE_PROFILE_COLUMNS).toContain('school_id');
    });

    it('includes amount and is_mandatory', () => {
      expect(FEE_PROFILE_COLUMNS).toContain('amount');
      expect(FEE_PROFILE_COLUMNS).toContain('is_mandatory');
    });
  });
});

describe('Compound column selections', () => {
  describe('SELECT_STUDENT_WITH_PROFILE', () => {
    it('includes both student and profile columns', () => {
      expect(SELECT_STUDENT_WITH_PROFILE).toContain('admission_number');
      expect(SELECT_STUDENT_WITH_PROFILE).toContain('full_name');
    });
  });

  describe('SELECT_INVOICE_WITH_STUDENT', () => {
    it('includes invoice and student data', () => {
      expect(SELECT_INVOICE_WITH_STUDENT).toContain('invoice_number');
      expect(SELECT_INVOICE_WITH_STUDENT).toContain('students');
    });
  });

  describe('SELECT_INVOICE_WITH_ITEMS', () => {
    it('includes invoice_items join', () => {
      expect(SELECT_INVOICE_WITH_ITEMS).toContain('invoice_items');
    });

    it('includes description in items', () => {
      expect(SELECT_INVOICE_WITH_ITEMS).toContain('description');
    });
  });

  describe('SELECT_GRADE_WITH_DETAILS', () => {
    it('includes grade, student, and assessment data', () => {
      expect(SELECT_GRADE_WITH_DETAILS).toContain('score');
      expect(SELECT_GRADE_WITH_DETAILS).toContain('students');
      expect(SELECT_GRADE_WITH_DETAILS).toContain('assessments');
    });
  });
});

describe('COLUMN_SELECTIONS map', () => {
  it('has all expected keys', () => {
    const expectedKeys = [
      'student', 'profile', 'invoice', 'payment', 'grade',
      'assessment', 'attendance', 'feeProfile',
      'studentWithProfile', 'invoiceWithStudent', 'invoiceWithItems', 'gradeWithDetails',
    ];
    expectedKeys.forEach((key) => {
      expect(COLUMN_SELECTIONS).toHaveProperty(key);
    });
  });

  it('student selection matches STUDENT_COLUMNS', () => {
    expect(COLUMN_SELECTIONS.student).toBe(STUDENT_COLUMNS);
  });

  it('invoiceWithStudent matches SELECT_INVOICE_WITH_STUDENT', () => {
    expect(COLUMN_SELECTIONS.invoiceWithStudent).toBe(SELECT_INVOICE_WITH_STUDENT);
  });
});

describe('applyQueryLimit', () => {
  it('calls .limit() on the query with config default', () => {
    const mockQuery = makeMockQuery();
    applyQueryLimit(mockQuery);
    expect(mockQuery.limit).toHaveBeenCalledWith(100);
  });

  it('uses customLimit when provided', () => {
    const mockQuery = makeMockQuery();
    applyQueryLimit(mockQuery, 50);
    expect(mockQuery.limit).toHaveBeenCalledWith(50);
  });

  it('returns the query result of .limit()', () => {
    const mockQuery = makeMockQuery();
    const result = applyQueryLimit(mockQuery);
    expect(result).toBe(mockQuery);
  });
});

describe('applyPagination', () => {
  it('calls .range() with correct start and end for page 1', () => {
    const mockQuery = makeMockQuery();
    applyPagination(mockQuery, 1, 20);
    expect(mockQuery.range).toHaveBeenCalledWith(0, 19);
  });

  it('calculates correct range for page 2', () => {
    const mockQuery = makeMockQuery();
    applyPagination(mockQuery, 2, 20);
    expect(mockQuery.range).toHaveBeenCalledWith(20, 39);
  });

  it('calculates correct range for page 3 with pageSize 10', () => {
    const mockQuery = makeMockQuery();
    applyPagination(mockQuery, 3, 10);
    expect(mockQuery.range).toHaveBeenCalledWith(20, 29);
  });

  it('caps pageSize at config maxPageSize (100)', () => {
    const mockQuery = makeMockQuery();
    applyPagination(mockQuery, 1, 500); // requested 500, max is 100
    expect(mockQuery.range).toHaveBeenCalledWith(0, 99);
  });

  it('returns the query result of .range()', () => {
    const mockQuery = makeMockQuery();
    const result = applyPagination(mockQuery, 1, 20);
    expect(result).toBe(mockQuery);
  });
});

describe('applyOrdering', () => {
  it('calls .order() with descending as default', () => {
    const mockQuery = makeMockQuery();
    applyOrdering(mockQuery, 'created_at');
    expect(mockQuery.order).toHaveBeenCalledWith('created_at', { ascending: false });
  });

  it('calls .order() with ascending=true when specified', () => {
    const mockQuery = makeMockQuery();
    applyOrdering(mockQuery, 'full_name', true);
    expect(mockQuery.order).toHaveBeenCalledWith('full_name', { ascending: true });
  });

  it('returns the query result of .order()', () => {
    const mockQuery = makeMockQuery();
    const result = applyOrdering(mockQuery, 'created_at');
    expect(result).toBe(mockQuery);
  });
});

describe('buildSafeQuery', () => {
  it('applies default limit when no options provided', () => {
    const mockQuery = makeMockQuery();
    buildSafeQuery(mockQuery);
    expect(mockQuery.limit).toHaveBeenCalledWith(100);
  });

  it('applies custom limit', () => {
    const mockQuery = makeMockQuery();
    buildSafeQuery(mockQuery, { limit: 25 });
    expect(mockQuery.limit).toHaveBeenCalledWith(25);
  });

  it('applies pagination when page and pageSize are given', () => {
    const mockQuery = makeMockQuery();
    buildSafeQuery(mockQuery, { page: 2, pageSize: 20 });
    expect(mockQuery.range).toHaveBeenCalledWith(20, 39);
    expect(mockQuery.limit).not.toHaveBeenCalled();
  });

  it('applies ordering when orderBy is specified', () => {
    const mockQuery = makeMockQuery();
    buildSafeQuery(mockQuery, { orderBy: 'created_at' });
    // ascending defaults to false in applyOrdering when options.ascending is undefined
    expect(mockQuery.order).toHaveBeenCalledWith('created_at', { ascending: false });
  });

  it('applies ordering with ascending flag', () => {
    const mockQuery = makeMockQuery();
    buildSafeQuery(mockQuery, { orderBy: 'full_name', ascending: true });
    expect(mockQuery.order).toHaveBeenCalledWith('full_name', { ascending: true });
  });

  it('does not call order when orderBy is not specified', () => {
    const mockQuery = makeMockQuery();
    buildSafeQuery(mockQuery, { limit: 10 });
    expect(mockQuery.order).not.toHaveBeenCalled();
  });

  it('combines pagination and ordering', () => {
    const mockQuery = makeMockQuery();
    buildSafeQuery(mockQuery, { page: 1, pageSize: 10, orderBy: 'created_at', ascending: false });
    expect(mockQuery.range).toHaveBeenCalledWith(0, 9);
    expect(mockQuery.order).toHaveBeenCalledWith('created_at', { ascending: false });
  });

  it('returns the (chained) query', () => {
    const mockQuery = makeMockQuery();
    const result = buildSafeQuery(mockQuery, { limit: 50 });
    expect(result).toBe(mockQuery);
  });
});
