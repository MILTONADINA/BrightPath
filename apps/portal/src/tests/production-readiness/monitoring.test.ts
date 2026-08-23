/**
 * Production Readiness Tests - Phase 7: Monitoring & Production Readiness
 * Tests system health, error tracking, performance monitoring, and feature flags
 */

import { describe, it, expect, beforeAll } from 'vitest';
import { supabase } from '@/integrations/supabase/client';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

function baselineMigrationSource(): string {
  const candidates = [
    path.join(process.cwd(), 'supabase/migrations/20260117000000_baseline.sql'),
    path.join(process.cwd(), '../../supabase/migrations/20260117000000_baseline.sql'),
  ];
  const migration = candidates.find(existsSync);
  if (!migration) throw new Error('Cannot locate the canonical Supabase baseline migration');
  return readFileSync(migration, 'utf8');
}

describe('Phase 7: Monitoring & Production Readiness', () => {
  let testTenantId: string;

  beforeAll(async () => {
    // Login as admin
    await supabase.auth.signInWithPassword({
      email: 'admin@a1.test',
      password: 'Test@2024!',
    });

    // Get tenant
    const { data: profile } = await supabase
      .from('profiles')
      .select('tenant_id')
      .limit(1)
      .maybeSingle();

    if (profile) {
      testTenantId = profile.tenant_id;
    }
  });

  describe('System Health Monitoring', () => {
    it('should record system health metrics', async () => {
      if (!testTenantId) {
        console.warn('⚠️ No tenant for health metrics test');
        return;
      }

      const { data, error } = await supabase
        .from('system_health_metrics')
        .insert({
          tenant_id: testTenantId,
          metric_type: 'cpu',
          value: 45.5,
          unit: 'percent',
          recorded_at: new Date().toISOString(),
        })
        .select()
        .maybeSingle();

      expect(error).toBeNull();
      expect(data).toBeDefined();
      expect(data?.metric_type).toBe('cpu');
      expect(data?.value).toBe(45.5);
    });

    it('should query recent health metrics', async () => {
      if (!testTenantId) return;

      const { data, error } = await supabase
        .from('system_health_metrics')
        .select('*')
        .eq('tenant_id', testTenantId)
        .order('recorded_at', { ascending: false })
        .limit(10);

      expect(error).toBeNull();
      expect(Array.isArray(data)).toBe(true);
    });
  });

  describe('Error Tracking', () => {
    it('should log errors with severity', async () => {
      const { data, error } = await supabase
        .from('error_logs')
        .insert({
          tenant_id: testTenantId,
          error_type: 'frontend',
          severity: 'high',
          message: 'Test error message',
          context: { test: true },
        })
        .select()
        .maybeSingle();

      expect(error).toBeNull();
      expect(data).toBeDefined();
      expect(data?.severity).toBe('high');
      expect(data?.resolved).toBe(false);
    });

    it('should mark errors as resolved', async () => {
      const { data: { user } } = await supabase.auth.getUser();

      // Create an error
      const { data: errorLog } = await supabase
        .from('error_logs')
        .insert({
          tenant_id: testTenantId,
          error_type: 'backend',
          severity: 'medium',
          message: 'Error to be resolved',
        })
        .select()
        .maybeSingle();

      if (!errorLog) return;

      // Resolve it
      const { data: resolved, error } = await supabase
        .from('error_logs')
        .update({
          resolved: true,
          resolved_at: new Date().toISOString(),
          resolved_by: user?.id,
        })
        .eq('id', errorLog.id)
        .select()
        .maybeSingle();

      expect(error).toBeNull();
      expect(resolved?.resolved).toBe(true);
      expect(resolved?.resolved_by).toBe(user?.id);
    });

    it('should filter errors by severity', async () => {
      const { data, error } = await supabase
        .from('error_logs')
        .select('*')
        .in('severity', ['high', 'critical'])
        .eq('resolved', false)
        .limit(50);

      expect(error).toBeNull();
      expect(Array.isArray(data)).toBe(true);
      data?.forEach((err) => {
        expect(['high', 'critical']).toContain(err.severity);
      });
    });
  });

  describe('Performance Monitoring', () => {
    it('should record performance metrics', async () => {
      const { data, error } = await supabase
        .from('performance_metrics')
        .insert({
          tenant_id: testTenantId,
          page_route: '/dashboard',
          metric_name: 'lcp',
          value: 2400,
          device_type: 'desktop',
        })
        .select()
        .maybeSingle();

      expect(error).toBeNull();
      expect(data).toBeDefined();
      expect(data?.metric_name).toBe('lcp');
      expect(data?.value).toBe(2400);
    });

    it('should aggregate performance by route', async () => {
      const { data, error } = await supabase
        .from('performance_metrics')
        .select('page_route, metric_name, value')
        .eq('page_route', '/dashboard')
        .limit(100);

      expect(error).toBeNull();
      expect(Array.isArray(data)).toBe(true);
    });
  });

  describe('Feature Flags', () => {
    it('should create feature flags', async () => {
      if (!testTenantId) return;

      const flagKey = `test_feature_${Date.now()}`;
      
      const { data, error } = await supabase
        .from('tenant_feature_flags')
        .insert({
          tenant_id: testTenantId,
          feature_key: flagKey,
          is_enabled: false,
          rollout_percentage: 25,
        })
        .select()
        .maybeSingle();

      expect(error).toBeNull();
      expect(data).toBeDefined();
      expect(data?.feature_key).toBe(flagKey);
      expect(data?.is_enabled).toBe(false);
      expect(data?.rollout_percentage).toBe(25);
    });

    it('should toggle feature flags', async () => {
      if (!testTenantId) return;

      // Create a flag
      const { data: flag } = await supabase
        .from('tenant_feature_flags')
        .insert({
          tenant_id: testTenantId,
          feature_key: `toggle_test_${Date.now()}`,
          is_enabled: false,
        })
        .select()
        .maybeSingle();

      if (!flag) return;

      // Toggle it
      const { data: toggled, error } = await supabase
        .from('tenant_feature_flags')
        .update({ is_enabled: true })
        .eq('id', flag.id)
        .select()
        .maybeSingle();

      expect(error).toBeNull();
      expect(toggled?.is_enabled).toBe(true);
    });

    it('should prevent duplicate feature keys per tenant', async () => {
      expect(baselineMigrationSource()).toMatch(
        /CREATE UNIQUE INDEX "tenant_feature_flags_tenant_id_feature_key_key"\s+ON "public"\."tenant_feature_flags"\("tenant_id", "feature_key"\)/,
      );
    });
  });

  describe('System Notifications', () => {
    it('should create system notifications', async () => {
      const { data, error } = await supabase
        .from('system_notifications')
        .insert({
          tenant_id: testTenantId,
          title: 'Test Notification',
          message: 'This is a test notification',
          notification_type: 'info',
          priority: 'medium',
        })
        .select()
        .maybeSingle();

      expect(error).toBeNull();
      expect(data).toBeDefined();
      expect(data?.title).toBe('Test Notification');
      expect(data?.is_read).toBe(false);
    });

    it('should mark notifications as read', async () => {
      // Create notification
      const { data: notification } = await supabase
        .from('system_notifications')
        .insert({
          tenant_id: testTenantId,
          title: 'Notification to Read',
          message: 'Please read this',
          notification_type: 'info',
          priority: 'low',
        })
        .select()
        .maybeSingle();

      if (!notification) return;

      // Mark as read
      const { data: read, error } = await supabase
        .from('system_notifications')
        .update({ is_read: true })
        .eq('id', notification.id)
        .select()
        .maybeSingle();

      expect(error).toBeNull();
      expect(read?.is_read).toBe(true);
    });

    it('should filter notifications by priority', async () => {
      const { data, error } = await supabase
        .from('system_notifications')
        .select('*')
        .in('priority', ['high', 'urgent'])
        .eq('is_read', false)
        .limit(20);

      expect(error).toBeNull();
      expect(Array.isArray(data)).toBe(true);
      data?.forEach((notif) => {
        expect(['high', 'urgent']).toContain(notif.priority);
      });
    });
  });

  describe('Backup Logging', () => {
    it('should log backup operations', async () => {
      const { data, error } = await supabase
        .from('backup_logs')
        .insert({
          tenant_id: testTenantId,
          backup_type: 'full',
          status: 'completed',
          file_size: 1024000,
          file_path: '/backups/test-backup.sql',
          started_at: new Date().toISOString(),
          completed_at: new Date().toISOString(),
        })
        .select()
        .maybeSingle();

      expect(error).toBeNull();
      expect(data).toBeDefined();
      expect(data?.backup_type).toBe('full');
      expect(data?.status).toBe('completed');
    });

    it('should track backup failures', async () => {
      const { data, error } = await supabase
        .from('backup_logs')
        .insert({
          tenant_id: testTenantId,
          backup_type: 'incremental',
          status: 'failed',
          error_message: 'Disk space full',
          started_at: new Date().toISOString(),
        })
        .select()
        .maybeSingle();

      expect(error).toBeNull();
      expect(data?.status).toBe('failed');
      expect(data?.error_message).toBeDefined();
    });
  });

  describe('Deployment Tracking', () => {
    it('should track deployments', async () => {
      const { data: { user } } = await supabase.auth.getUser();

      const { data, error } = await supabase
        .from('deployments')
        .insert({
          version: '1.0.0',
          environment: 'staging',
          status: 'completed',
          deployed_by: user?.id,
          release_notes: 'Phase 7 deployment',
          started_at: new Date().toISOString(),
          completed_at: new Date().toISOString(),
        })
        .select()
        .maybeSingle();

      expect(error).toBeNull();
      expect(data).toBeDefined();
      expect(data?.version).toBe('1.0.0');
      expect(data?.status).toBe('completed');
    });
  });
});
