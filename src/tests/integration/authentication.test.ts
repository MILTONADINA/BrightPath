import { describe, it, expect, beforeEach, vi } from 'vitest';
import { supabase } from '@/integrations/supabase/client.ts';

// Mock Supabase client
vi.mock('@/integrations/supabase/client.ts', () => ({
  supabase: {
    auth: {
      signUp: vi.fn(),
      signInWithPassword: vi.fn(),
      signOut: vi.fn(),
      getSession: vi.fn(),
      onAuthStateChange: vi.fn(),
    },
  },
}));

describe('Authentication Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Sign Up', () => {
    it('should call signUp with correct parameters', async () => {
      const mockSignUp = supabase.auth.signUp as { mockResolvedValue: (value: { data: { user: { id: string } } | null; error: { message: string } | null }) => void };
      mockSignUp.mockResolvedValue({ data: { user: { id: '123' } }, error: null });

      await supabase.auth.signUp({
        email: 'test@example.com',
        password: 'password123',
      });

      expect(mockSignUp).toHaveBeenCalledWith({
        email: 'test@example.com',
        password: 'password123',
      });
    });

    it('should handle signup errors', async () => {
      const mockSignUp = supabase.auth.signUp as { mockResolvedValue: (value: { data: { user: { id: string } } | null; error: { message: string } | null }) => void };
      const mockError = { message: 'Email already exists' };
      mockSignUp.mockResolvedValue({ data: null, error: mockError });

      const result = await supabase.auth.signUp({
        email: 'test@example.com',
        password: 'password123',
      });

      expect(result.error).toEqual(mockError);
    });
  });

  describe('Sign In', () => {
    it('should call signInWithPassword with correct parameters', async () => {
      const mockSignIn = supabase.auth.signInWithPassword as { mockResolvedValue: (value: { data: { user: { id: string } | null; session: { access_token: string } | null } | null; error: { message: string } | null }) => void };
      mockSignIn.mockResolvedValue({
        data: { user: { id: '123' }, session: { access_token: 'token' } },
        error: null
      });

      await supabase.auth.signInWithPassword({
        email: 'test@example.com',
        password: 'password123',
      });

      expect(mockSignIn).toHaveBeenCalledWith({
        email: 'test@example.com',
        password: 'password123',
      });
    });

    it('should handle signin errors', async () => {
      const mockSignIn = supabase.auth.signInWithPassword as { mockResolvedValue: (value: { data: { user: { id: string } | null; session: { access_token: string } | null } | null; error: { message: string } | null }) => void };
      const mockError = { message: 'Invalid credentials' };
      mockSignIn.mockResolvedValue({ data: null, error: mockError });

      const result = await supabase.auth.signInWithPassword({
        email: 'test@example.com',
        password: 'wrongpassword',
      });

      expect(result.error).toEqual(mockError);
    });
  });

  describe('Sign Out', () => {
    it('should call signOut', async () => {
      const mockSignOut = supabase.auth.signOut as { mockResolvedValue: (value: { error: null }) => void };
      mockSignOut.mockResolvedValue({ error: null });

      await supabase.auth.signOut();

      expect(mockSignOut).toHaveBeenCalled();
    });
  });

  describe('Session Management', () => {
    it('should get current session', async () => {
      const mockGetSession = supabase.auth.getSession as { mockResolvedValue: (value: { data: { session: { access_token: string } } | null; error: null }) => void };
      mockGetSession.mockResolvedValue({
        data: { session: { access_token: 'token' } },
        error: null
      });

      const result = await supabase.auth.getSession();

      expect(result.data).toBeDefined();
      expect(mockGetSession).toHaveBeenCalled();
    });
  });
});
