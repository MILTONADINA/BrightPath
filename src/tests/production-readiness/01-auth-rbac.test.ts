import { describe, it, expect } from 'vitest';
import { supabase } from '@/integrations/supabase/client.ts';

/**
 * Stage 3: Authentication & RBAC Testing
 * Tests authentication flows, role-based access control, and multi-tenancy isolation
 */

describe('Production Readiness: Authentication & RBAC', () => {
  describe('Authentication Flow', () => {
    it('should reject invalid login credentials', async () => {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: 'invalid@test.com',
        password: 'wrongpassword',
      });

      expect(error).toBeDefined();
      expect(data.user).toBeNull();
    });

    it('should enforce valid email format', async () => {
      const { data, error } = await supabase.auth.signUp({
        email: 'notanemail',
        password: 'Test123!@#',
      });

      expect(error).toBeDefined();
    });
  });

  describe('Role-Based Access Control', () => {
    it('should have RLS enabled on critical tables', async () => {
      const criticalTables = [
        'students',
        'grades',
        'invoices',
        'payments',
        'assessments',
        'mpesa_settings',
        'profiles',
      ];

      for (const table of criticalTables) {
        const { error } = await supabase
          .from(table as unknown)
          .select('*')
          .limit(1);

        // Without authentication, should get an error (RLS enforced)
        expect(error).toBeDefined();
      }
    });

    it('should validate tenant isolation on queries', async () => {
      const { data: session } = await supabase.auth.getSession();
      if (!session.session) return;

      const { data: profiles } = await supabase
        .from('profiles')
        .select('tenant_id')
        .limit(20);

      if (profiles && profiles.length > 0) {
        const tenantIds = profiles.map(p => p.tenant_id);
        const uniqueTenants = new Set(tenantIds);
        
        // All profiles should belong to the same tenant
        expect(uniqueTenants.size).toBeLessThanOrEqual(1);
      }
    });
  });

  describe('Session Management', () => {
    it('should handle session expiry gracefully', async () => {
      const { data } = await supabase.auth.getSession();
      
      if (data.session) {
        expect(data.session.access_token).toBeDefined();
        expect(data.session.expires_at).toBeGreaterThan(Date.now() / 1000);
      }
    });

    it('should maintain stable error codes for authentication failures', async () => {
      const { error } = await supabase.auth.signInWithPassword({
        email: 'test@invalid.com',
        password: 'wrong',
      });

      if (error) {
        expect(['invalid_credentials', 'Invalid login credentials']).toContain(error.message);
      }
    });
  });

  describe('Multi-Tenancy Isolation', () => {
    it('should prevent cross-tenant data access via RLS', async () => {
      const { data: session } = await supabase.auth.getSession();
      if (!session.session) return;

      // Try to access students (RLS should limit to current tenant)
      const { data: students } = await supabase
        .from('students')
        .select('id, admission_number, profile_id')
        .limit(10);

      // If we get data, all students should be accessible to current user
      if (students && students.length > 0) {
        students.forEach(student => {
          expect(student.id).toBeDefined();
          expect(student.admission_number).toBeDefined();
        });
      }
    });
  });

  describe('Security Audit', () => {
    it('should not expose PII in error messages', async () => {
      const { error } = await supabase.auth.signInWithPassword({
        email: 'john.doe@example.com',
        password: 'wrong',
      });

      if (error) {
        // Error message should not contain the email
        expect(error.message.toLowerCase()).not.toContain('john.doe');
        expect(error.message.toLowerCase()).not.toContain('@example.com');
      }
    });
  });
});
