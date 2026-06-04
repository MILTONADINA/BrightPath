/**
 * Tests for lib/api/policies.ts
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPatch = vi.fn();
const mockDelete = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    patch: (...args: unknown[]) => mockPatch(...args),
    delete: (...args: unknown[]) => mockDelete(...args),
  },
}));

import {
  fetchPolicyTemplates,
  createPolicyTemplate,
  updatePolicyTemplate,
  deletePolicyTemplate,
  distributePolicyTemplate,
} from '@/lib/api/policies';

describe('api/policies', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: [] });
    mockPost.mockResolvedValue({ data: {} });
    mockPatch.mockResolvedValue({ data: {} });
    mockDelete.mockResolvedValue({ data: {} });
  });

  // ---- fetchPolicyTemplates ----

  it('fetchPolicyTemplates calls GET /platform/policies without params when no orgId', async () => {
    mockGet.mockResolvedValue({
      data: [{ id: 'p1', policy_type: 'grading', policy_key: 'pass_mark', is_active: true }],
    });
    const result = await fetchPolicyTemplates();
    expect(mockGet).toHaveBeenCalledWith('/platform/policies', { params: {} });
    expect(result).toHaveLength(1);
    expect(result[0].policy_key).toBe('pass_mark');
  });

  it('fetchPolicyTemplates passes organizationId filter when provided', async () => {
    mockGet.mockResolvedValue({ data: [] });
    await fetchPolicyTemplates('org1');
    expect(mockGet).toHaveBeenCalledWith('/platform/policies', {
      params: { organizationId: 'org1' },
    });
  });

  it('fetchPolicyTemplates returns multiple templates', async () => {
    mockGet.mockResolvedValue({
      data: [
        { id: 'p1', policy_type: 'grading', policy_key: 'pass_mark', is_active: true },
        { id: 'p2', policy_type: 'attendance', policy_key: 'threshold', is_active: true },
      ],
    });
    const result = await fetchPolicyTemplates('org1');
    expect(result).toHaveLength(2);
  });

  // ---- createPolicyTemplate ----

  it('createPolicyTemplate posts to /platform/policies and returns created template', async () => {
    const input = {
      organization_id: 'org1',
      template_type: 'grading',
      name: 'Grading Policy',
      description: 'Standard grading policy',
      template_data: { pass_mark: 50 },
    };
    mockPost.mockResolvedValue({
      data: { id: 'new-policy', ...input, policy_type: 'grading', policy_key: 'grading_policy', is_active: true },
    });
    const result = await createPolicyTemplate(input);
    expect(mockPost).toHaveBeenCalledWith('/platform/policies', input);
    expect(result.id).toBe('new-policy');
  });

  // ---- updatePolicyTemplate ----

  it('updatePolicyTemplate patches /platform/policies/:id', async () => {
    const updates = { name: 'Updated Grading Policy', description: 'Updated description' };
    mockPatch.mockResolvedValue({
      data: { id: 'p1', policy_type: 'grading', policy_key: 'pass_mark', is_active: true, ...updates },
    });
    const result = await updatePolicyTemplate('p1', updates);
    expect(mockPatch).toHaveBeenCalledWith('/platform/policies/p1', updates);
    expect(result.id).toBe('p1');
  });

  it('updatePolicyTemplate supports partial updates', async () => {
    mockPatch.mockResolvedValue({
      data: { id: 'p2', policy_type: 'attendance', policy_key: 'threshold', is_active: false },
    });
    await updatePolicyTemplate('p2', { template_data: { threshold: 80 } });
    expect(mockPatch).toHaveBeenCalledWith('/platform/policies/p2', {
      template_data: { threshold: 80 },
    });
  });

  // ---- deletePolicyTemplate ----

  it('deletePolicyTemplate calls DELETE /platform/policies/:id', async () => {
    await deletePolicyTemplate('p3');
    expect(mockDelete).toHaveBeenCalledWith('/platform/policies/p3');
  });

  // ---- distributePolicyTemplate ----

  it('distributePolicyTemplate throws because no backend route exists', async () => {
    const input = { template_id: 'p1', tenant_ids: ['t1', 't2', 't3'] };
    await expect(distributePolicyTemplate(input)).rejects.toThrow(
      'Policy distribution is not available yet.',
    );
    expect(mockPost).not.toHaveBeenCalled();
  });
});
