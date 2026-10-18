/**
 * Tests for lib/api/parent-verification.ts
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockPost = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    post: (...args: unknown[]) => mockPost(...args),
  },
}));

const mockGetUser = vi.fn();
vi.mock('@/lib/auth/authService', () => ({
  getUser: (...args: unknown[]) => mockGetUser(...args),
}));

import {
  createOtpCode,
  verifyOtpCode,
  createParentVerification,
  getCurrentParentUser,
} from '@/lib/api/parent-verification';

describe('api/parent-verification', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPost.mockResolvedValue({ data: {} });
    mockGetUser.mockResolvedValue(null);
  });

  // ---- createOtpCode ----

  it('createOtpCode posts to /guardians/verify/otp and returns void (no code leak)', async () => {
    mockPost.mockResolvedValue({ data: { success: true } });
    const result = await createOtpCode('parent1', 'student1', 'phone');
    expect(mockPost).toHaveBeenCalledWith('/guardians/verify/otp', {
      parent_id: 'parent1',
      student_id: 'student1',
      method: 'phone',
    });
    // The code is delivered out-of-band; the client never receives it.
    expect(result).toBeUndefined();
  });

  it('createOtpCode supports email method', async () => {
    mockPost.mockResolvedValue({ data: { success: true } });
    const result = await createOtpCode('parent2', 'student2', 'email');
    expect(mockPost).toHaveBeenCalledWith('/guardians/verify/otp', {
      parent_id: 'parent2',
      student_id: 'student2',
      method: 'email',
    });
    expect(result).toBeUndefined();
  });

  // ---- verifyOtpCode ----

  it('verifyOtpCode posts to /guardians/verify/otp/validate and returns OTP record', async () => {
    const otpRecord = {
      id: 'otp1',
      code: '123456',
      expires_at: '2026-01-01T12:00:00Z',
      used: true,
      verification_method: 'phone' as const,
      created_at: '2026-01-01T11:55:00Z',
    };
    mockPost.mockResolvedValue({ data: otpRecord });
    const result = await verifyOtpCode('parent1', 'student1', '123456');
    expect(mockPost).toHaveBeenCalledWith('/guardians/verify/otp/validate', {
      parent_id: 'parent1',
      student_id: 'student1',
      code: '123456',
    });
    expect(result.id).toBe('otp1');
    expect(result.used).toBe(true);
  });

  // ---- createParentVerification ----

  it('createParentVerification posts to /guardians/verify with all fields', async () => {
    await createParentVerification('parent1', 'student1', 'phone');
    expect(mockPost).toHaveBeenCalledWith('/guardians/verify', {
      parent_id: 'parent1',
      student_id: 'student1',
      verification_method: 'phone',
    });
  });

  it('createParentVerification supports email method', async () => {
    await createParentVerification('parent2', 'student2', 'email');
    expect(mockPost).toHaveBeenCalledWith('/guardians/verify', {
      parent_id: 'parent2',
      student_id: 'student2',
      verification_method: 'email',
    });
  });

  // ---- getCurrentParentUser ----

  it('getCurrentParentUser delegates to getUser', async () => {
    mockGetUser.mockResolvedValue({ id: 'parent1', email: 'parent@example.com' });
    const result = await getCurrentParentUser();
    expect(mockGetUser).toHaveBeenCalled();
    expect(result).toEqual({ id: 'parent1', email: 'parent@example.com' });
  });

  it('getCurrentParentUser returns null when not logged in', async () => {
    mockGetUser.mockResolvedValue(null);
    const result = await getCurrentParentUser();
    expect(result).toBeNull();
  });
});
