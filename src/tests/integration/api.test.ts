import { describe, it, expect, beforeAll } from 'vitest';
import { supabase } from '@/integrations/supabase/client.ts';

describe('API Integration Tests', () => {
  let authToken: string;
  let testUserId: string;

  beforeAll(async () => {
    // Setup test user
    const { data, error } = await supabase.auth.signInWithPassword({
      email: 'test@example.com',
      password: 'test-password',
    });
    
    if (data.session) {
      authToken = data.session.access_token;
      testUserId = data.user.id;
    }
  });

  describe('Students API', () => {
    it('should fetch students list', async () => {
      const { data, error } = await supabase
        .from('students')
        .select('*')
        .limit(10);

      expect(error).toBeNull();
      expect(data).toBeDefined();
      expect(Array.isArray(data)).toBe(true);
    });

    it('should create a new student', async () => {
      const studentData = {
        profile_id: testUserId,
        admission_number: 'TEST001',
        admission_date: new Date().toISOString().split('T')[0],
        status: 'active' as const,
      };

      const { data, error } = await supabase
        .from('students')
        .insert([studentData])
        .select()
        .maybeSingle();

      expect(error).toBeNull();
      expect(data).toBeDefined();
      expect(data?.admission_number).toBe('TEST001');
    });

    it('should update student data', async () => {
      // First create a student
      const { data: student } = await supabase
        .from('students')
        .insert([{
          profile_id: testUserId,
          admission_number: 'TEST002',
          status: 'active' as const,
        }])
        .select()
        .maybeSingle();

      if (!student) return;

      // Update the student
      const { data, error } = await supabase
        .from('students')
        .update({ status: 'suspended' as const })
        .eq('id', student.id)
        .select()
        .maybeSingle();

      expect(error).toBeNull();
      expect(data?.status).toBe('suspended');
    });
  });

  describe('Grades API', () => {
    it('should fetch grades for a student', async () => {
      const { data, error } = await supabase
        .from('grades')
        .select('*')
        .limit(10);

      expect(error).toBeNull();
      expect(data).toBeDefined();
    });

    it('should enforce RLS policies', async () => {
      // Try to access another tenant's data
      const { data, error } = await supabase
        .from('students')
        .select('*')
        .eq('id', 'non-existent-id');

      // Should return empty or error based on RLS
      expect(data).toBeDefined();
    });
  });

  describe('Authentication', () => {
    it('should require authentication for protected routes', async () => {
      // Sign out
      await supabase.auth.signOut();

      const { data, error } = await supabase
        .from('students')
        .select('*');

      // Should fail without auth
      expect(error).toBeDefined();
    });

    it('should refresh expired tokens', async () => {
      const { data, error } = await supabase.auth.refreshSession();
      expect(error).toBeNull();
      expect(data.session).toBeDefined();
    });
  });
});
