import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../backend-api-client', () => ({
  backendApi: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
  },
}));

import { backendApi } from '../backend-api-client';
import {
  createFeePolicyDraft,
  feePolicyErrorMessage,
  fetchFeePolicies,
  fetchFeePolicySchools,
  publishFeePolicyDraft,
  updateFeePolicyDraft,
  type FeePolicyVersion,
} from './fee-policies';

const draft: FeePolicyVersion = {
  id: 'policy-1',
  policy_id: 'policy-1',
  status: 'draft',
  revision: 2,
  version_no: null,
  organization_id: null,
  academic_year_id: 'year-1',
  name: 'Term 1',
  cohort_grade_level_id: null,
  cohort_all_grades: true,
  currency: 'KES',
  due_rule: 'day_of_month',
  due_offset: 10,
  discount_precedence: ['sibling'],
  fee_structure_ids: ['fee-1'],
  lines: [],
  created_by: 'drafter-1',
  updated_by: 'drafter-1',
  published_by: null,
  published_at: null,
  created_at: '2026-11-10T08:00:00.000Z',
  updated_at: '2026-11-10T08:00:00.000Z',
};

describe('fee policy API (BP-FEE-POLICY-DRAFT-001 / PUBLISH-001)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('lists drafts and published versions for one academic year, max 100 per page', async () => {
    vi.mocked(backendApi.get).mockResolvedValueOnce({
      data: { data: [draft], meta: { total: 1, limit: 100, hasMore: false, nextCursor: null } },
    });

    const page = await fetchFeePolicies({ academicYearId: 'year-1' });

    expect(backendApi.get).toHaveBeenCalledWith('/finance/fee-policy-drafts', {
      params: { academic_year_id: 'year-1', status: undefined, limit: 100 },
    });
    expect(page.data).toEqual([draft]);
    expect(page.meta.hasMore).toBe(false);
  });

  it('sends the operation id as the idempotency key so a retried create replays one draft', async () => {
    vi.mocked(backendApi.post).mockResolvedValue({ data: draft });

    await createFeePolicyDraft(
      { name: 'Term 1', academic_year_id: 'year-1' },
      'op-7',
    );
    await createFeePolicyDraft(
      { name: 'Term 1', academic_year_id: 'year-1' },
      'op-7',
    );

    const [first, second] = vi.mocked(backendApi.post).mock.calls;
    expect(first[0]).toBe('/finance/fee-policy-drafts');
    expect(first[2]).toEqual({ headers: { 'idempotency-key': 'fee-policy:create:op-7' } });
    expect(second[2]).toEqual(first[2]);
  });

  it('edits only with the revision it read, under an update-scoped key', async () => {
    vi.mocked(backendApi.patch).mockResolvedValue({ data: { ...draft, revision: 3 } });

    await updateFeePolicyDraft('policy-1', { expected_revision: 2, currency: 'UGX' }, 'op-8');

    expect(backendApi.patch).toHaveBeenCalledWith(
      '/finance/fee-policy-drafts/policy-1',
      { expected_revision: 2, currency: 'UGX' },
      { headers: { 'idempotency-key': 'fee-policy:update:op-8' } },
    );
  });

  it('publishes exactly the revision shown to the approver, under a publish-scoped key', async () => {
    vi.mocked(backendApi.post).mockResolvedValue({
      data: { ...draft, status: 'published', version_no: 1 },
    });

    const version = await publishFeePolicyDraft('policy-1', 2, 'op-9');

    expect(backendApi.post).toHaveBeenCalledWith(
      '/finance/fee-policy-drafts/policy-1/publish',
      { expected_revision: 2 },
      { headers: { 'idempotency-key': 'fee-policy:publish:op-9' } },
    );
    expect(version.version_no).toBe(1);
  });

  it('surfaces the server message for a refused publish instead of a generic failure', () => {
    const refused = {
      response: {
        status: 403,
        data: { message: 'A fee policy must be published by someone other than its drafter' },
      },
    };
    expect(feePolicyErrorMessage(refused, 'Could not publish')).toBe(
      'A fee policy must be published by someone other than its drafter',
    );
    expect(feePolicyErrorMessage(new Error('network'), 'Could not publish')).toBe(
      'Could not publish',
    );
  });

  it('joins a validation message array from the server into one line', () => {
    const invalid = {
      response: { status: 400, data: { message: ['name must not be blank', 'currency must be ISO'] } },
    };
    expect(feePolicyErrorMessage(invalid, 'x')).toBe('name must not be blank; currency must be ISO');
  });
});

describe('fetchFeePolicySchools (ADR-006 school choices)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('reads the caller-scoped school list and returns its rows', async () => {
    vi.mocked(backendApi.get).mockResolvedValueOnce({
      data: { data: [{ organization_id: 'school-alpha', name: 'Alpha' }] },
    });
    const schools = await fetchFeePolicySchools();
    expect(backendApi.get).toHaveBeenCalledWith('/finance/fee-policy-schools');
    expect(schools).toEqual([{ organization_id: 'school-alpha', name: 'Alpha' }]);
  });
});
