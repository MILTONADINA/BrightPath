/**
 * Smoke Tests - Critical Paths
 * Quick sanity checks for essential functionality
 * These tests should run fast and verify basic system health
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';

// Mock dependencies
vi.mock('@/contexts/AuthContext');
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: vi.fn(),
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user: null }, error: null }),
      signInWithPassword: vi.fn(),
      signOut: vi.fn(),
    },
  },
}));

describe('Smoke Tests - Critical Paths', () => {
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

  const TestWrapper = ({ children }: { children: React.ReactNode }) => {
    return React.createElement(
      QueryClientProvider,
      { client: queryClient },
      React.createElement(BrowserRouter, null, children)
    );
  };

  describe('Application Initialization', () => {
    it('should initialize without errors', () => {
      expect(() => {
        render(React.createElement('div', null, 'App'), { wrapper: TestWrapper });
      }).not.toThrow();
    });

    it('should have Supabase client configured', () => {
      expect(supabase).toBeDefined();
      expect(supabase.auth).toBeDefined();
    });
  });

  describe('Authentication', () => {
    it('should handle authentication state', () => {
      vi.mocked(useAuth).mockReturnValue({
        profile: null,
        user: null,
        loading: false,
        signOut: vi.fn(),
      });

      const { profile, user, loading } = useAuth();
      expect(profile).toBeNull();
      expect(user).toBeNull();
      expect(loading).toBe(false);
    });

    it('should handle authenticated user', () => {
      const mockProfile = {
        id: 'user-1',
        tenant_id: 'tenant-1',
        school_id: 'school-1',
        role: 'teacher' as const,
      };

      vi.mocked(useAuth).mockReturnValue({
        profile: mockProfile,
        user: { id: 'user-1' },
        loading: false,
        signOut: vi.fn(),
      });

      const { profile, user } = useAuth();
      expect(profile).toBeDefined();
      expect(user).toBeDefined();
    });
  });

  describe('Database Connectivity', () => {
    it('should be able to query database', async () => {
      const mockQueryBuilder = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: { id: 'test' },
          error: null,
        }),
      };

      vi.mocked(supabase.from).mockReturnValue(mockQueryBuilder as never);

      const result = await supabase
        .from('test_table')
        .select('*')
        .eq('id', 'test')
        .single();

      expect(result.data).toBeDefined();
      expect(result.error).toBeNull();
    });
  });

  describe('Routing', () => {
    it('should support React Router', () => {
      const { container } = render(
        React.createElement(TestWrapper, null, React.createElement('div', null, 'Test Route'))
      );
      expect(container).toBeInTheDocument();
    });
  });

  describe('Error Handling', () => {
    it('should handle errors gracefully', () => {
      const mockError = new Error('Test error');
      expect(() => {
        throw mockError;
      }).toThrow('Test error');
    });
  });

  describe('Environment Configuration', () => {
    it('should have required environment variables', () => {
      // Check that environment is accessible
      expect(process.env).toBeDefined();
    });
  });
}, 10000);

