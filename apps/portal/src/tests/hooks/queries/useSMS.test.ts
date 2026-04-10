/**
 * Tests for useSMS hooks (hooks/queries/useSMS.ts)
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, waitFor, cleanup, act } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/sms', () => ({
  fetchSMSMessages: vi.fn().mockResolvedValue([{ id: 'sms1', message: 'Hello' }]),
  fetchSMSTemplates: vi.fn().mockResolvedValue([{ id: 'tpl1', template_name: 'Attendance' }]),
  getSMSStats: vi.fn().mockResolvedValue({ sent: 100, failed: 2, delivered: 95 }),
  sendSMS: vi.fn().mockResolvedValue({ id: 'sms1', status: 'sent' }),
  sendBulkSMS: vi.fn().mockResolvedValue([{ id: 'sms1' }, { id: 'sms2' }]),
  createSMSTemplate: vi.fn().mockResolvedValue({ id: 'tpl1', template_name: 'Attendance' }),
  updateSMSTemplate: vi.fn().mockResolvedValue({ id: 'tpl1', template_name: 'Attendance Updated' }),
  deleteSMSTemplate: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1' },
    user: { id: 'u1' },
  }),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import {
  useSMSMessages,
  useSMSTemplates,
  useSMSStats,
  useSendSMS,
  useSendBulkSMS,
  useCreateSMSTemplate,
  useUpdateSMSTemplate,
  useDeleteSMSTemplate,
} from '@/hooks/queries/useSMS';

import * as smsApi from '@/lib/api/sms';

describe('useSMS hooks', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false, gcTime: 0 },
        mutations: { retry: false, gcTime: 0 },
      },
    });
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
  });

  const wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);

  describe('useSMSMessages', () => {
    it('fetches SMS messages without filters', async () => {
      const { result } = renderHook(() => useSMSMessages(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual([{ id: 'sms1', message: 'Hello' }]);
      expect(smsApi.fetchSMSMessages).toHaveBeenCalledWith(undefined);
    });

    it('fetches SMS messages with filters', async () => {
      const { result } = renderHook(
        () => useSMSMessages({ status: 'sent', limit: 50 }),
        { wrapper }
      );
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(smsApi.fetchSMSMessages).toHaveBeenCalledWith({ status: 'sent', limit: 50 });
    });
  });

  describe('useSMSTemplates', () => {
    it('fetches SMS templates without category', async () => {
      const { result } = renderHook(() => useSMSTemplates(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual([{ id: 'tpl1', template_name: 'Attendance' }]);
      expect(smsApi.fetchSMSTemplates).toHaveBeenCalledWith(undefined);
    });

    it('fetches SMS templates for a category', async () => {
      const { result } = renderHook(() => useSMSTemplates('attendance'), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(smsApi.fetchSMSTemplates).toHaveBeenCalledWith('attendance');
    });
  });

  describe('useSMSStats', () => {
    it('fetches SMS statistics', async () => {
      const { result } = renderHook(() => useSMSStats(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual({ sent: 100, failed: 2, delivered: 95 });
      expect(smsApi.getSMSStats).toHaveBeenCalled();
    });
  });

  describe('useSendSMS', () => {
    it('sends an SMS', async () => {
      const { result } = renderHook(() => useSendSMS(), { wrapper });
      await act(async () => {
        result.current.mutate({
          message: 'Hello',
          recipient_type: 'individual',
          phone_numbers: ['+254700000000'],
        } as Parameters<typeof result.current.mutate>[0]);
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(smsApi.sendSMS).toHaveBeenCalled();
    });
  });

  describe('useSendBulkSMS', () => {
    it('sends bulk SMS messages', async () => {
      const { result } = renderHook(() => useSendBulkSMS(), { wrapper });
      await act(async () => {
        result.current.mutate([
          { message: 'Hello', recipient_type: 'individual', phone_numbers: ['+254700000000'] },
          { message: 'Hi', recipient_type: 'individual', phone_numbers: ['+254711111111'] },
        ] as Parameters<typeof result.current.mutate>[0]);
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(smsApi.sendBulkSMS).toHaveBeenCalled();
    });
  });

  describe('useCreateSMSTemplate', () => {
    it('creates an SMS template', async () => {
      const { result } = renderHook(() => useCreateSMSTemplate(), { wrapper });
      await act(async () => {
        result.current.mutate({
          template_name: 'Attendance Alert',
          message_body: 'Your child was absent today.',
          category: 'attendance',
          tenant_id: 't1',
          is_active: true,
        } as Parameters<typeof result.current.mutate>[0]);
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(smsApi.createSMSTemplate).toHaveBeenCalled();
    });
  });

  describe('useUpdateSMSTemplate', () => {
    it('updates an SMS template', async () => {
      const { result } = renderHook(() => useUpdateSMSTemplate(), { wrapper });
      await act(async () => {
        result.current.mutate({ id: 'tpl1', data: { template_name: 'Attendance Updated' } });
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(smsApi.updateSMSTemplate).toHaveBeenCalledWith('tpl1', { template_name: 'Attendance Updated' });
    });
  });

  describe('useDeleteSMSTemplate', () => {
    it('deletes an SMS template', async () => {
      const { result } = renderHook(() => useDeleteSMSTemplate(), { wrapper });
      await act(async () => {
        result.current.mutate('tpl1');
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(smsApi.deleteSMSTemplate).toHaveBeenCalledWith('tpl1');
    });
  });
});
