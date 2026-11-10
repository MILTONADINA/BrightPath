/**
 * Tests for the backend-mediated client functions added for the portal hooks:
 *   - lib/api/auth/core.ts fetchCurrentUser  (GET /users/me/profile)
 *   - lib/api/financial/invoices.ts sendPaymentReminder
 *     (POST /finance/invoices/{id}/send-reminder, SendInvoiceReminderDto.channel)
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

const { mockGet, mockPost, backendMock } = vi.hoisted(() => {
  const mockGet = vi.fn();
  const mockPost = vi.fn();
  return {
    mockGet,
    mockPost,
    backendMock: {
      get: (...args: unknown[]) => mockGet(...args),
      post: (...args: unknown[]) => mockPost(...args),
    },
  };
});

vi.mock('@/lib/api/backendApi', () => ({ backendApi: backendMock }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: backendMock }));
vi.mock('@/lib/auth/supabase-client', () => ({ supabase: {} }));
vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import { fetchCurrentUser } from '@/lib/api/auth/core';
import { sendPaymentReminder } from '@/lib/api/financial/invoices';

describe('api/auth/core - fetchCurrentUser', () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockPost.mockReset();
  });

  it('reads the caller profile from the backend and keeps id and tenant', async () => {
    mockGet.mockResolvedValue({ data: { id: 'u-1', tenant_id: 't-1' } });

    await expect(fetchCurrentUser()).resolves.toEqual({ id: 'u-1', tenant_id: 't-1' });
    expect(mockGet).toHaveBeenCalledWith('/users/me/profile');
  });

  it('maps a null tenant_id (nullable column) to undefined', async () => {
    mockGet.mockResolvedValue({ data: { id: 'u-2', tenant_id: null } });

    const user = await fetchCurrentUser();
    expect(user).toEqual({ id: 'u-2', tenant_id: undefined });
  });

  it('returns null when the backend returns no profile', async () => {
    mockGet.mockResolvedValue({ data: null });

    await expect(fetchCurrentUser()).resolves.toBeNull();
  });
});

describe('api/financial/invoices - sendPaymentReminder', () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockPost.mockReset();
  });

  it('posts the channel to the invoice send-reminder endpoint and returns the body', async () => {
    mockPost.mockResolvedValue({ data: { sent: true } });

    const result = await sendPaymentReminder('inv-1', 'sms');

    expect(mockPost).toHaveBeenCalledWith('/finance/invoices/inv-1/send-reminder', {
      channel: 'sms',
    });
    expect(result).toEqual({ sent: true });
  });
});
