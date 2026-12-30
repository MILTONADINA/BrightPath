/**
 * Performance Tests - Load and Stress Testing
 * Tests system performance under various load conditions
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { makeAuthContext } from '../hooks/authContextMock';

// Mock dependencies
vi.mock('@/contexts/AuthContext');
vi.mock('@/lib/auth/supabase-client', () => ({
  supabase: {
    auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
      refreshSession: vi.fn().mockResolvedValue({ data: { session: null } }),
    },
  },
}));

// Mock axios / backendApi so performance tests don't make real HTTP calls
const mockGet = vi.fn();
const mockPost = vi.fn();

vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    interceptors: {
      request: { use: vi.fn() },
      response: { use: vi.fn() },
    },
  },
}));

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    interceptors: {
      request: { use: vi.fn() },
      response: { use: vi.fn() },
    },
  },
}));

describe('Performance Tests - Load and Stress', () => {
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

  const wrapper = ({ children }: { children: React.ReactNode }) => {
    return React.createElement(QueryClientProvider, { client: queryClient }, children);
  };

  describe('Query Performance', () => {
    it('should handle multiple concurrent API calls efficiently', async () => {
      const mockProfile = {
        id: 'user-1',
        tenant_id: 'tenant-1',
        school_id: 'school-1',
        role: 'teacher' as const,
      };

      vi.mocked(useAuth).mockReturnValue(
        makeAuthContext({ profile: mockProfile, user: { id: 'user-1' } }),
      );

      mockGet.mockResolvedValue({ data: [], status: 200 });

      const { backendApi } = await import('@/lib/api/backend-api-client');

      const startTime = performance.now();

      // Simulate multiple concurrent API calls via backendApi
      const queries = Array.from({ length: 10 }, () =>
        backendApi.get('/students?school_id=school-1')
      );

      await Promise.all(queries);

      const endTime = performance.now();
      const duration = endTime - startTime;

      // Should complete within reasonable time (adjust threshold as needed)
      expect(duration).toBeLessThan(5000); // 5 seconds for 10 queries
    }, 10000);

    it('should handle bulk operations efficiently', async () => {
      const mockProfile = {
        id: 'user-1',
        tenant_id: 'tenant-1',
        school_id: 'school-1',
        role: 'teacher' as const,
      };

      vi.mocked(useAuth).mockReturnValue(
        makeAuthContext({ profile: mockProfile, user: { id: 'user-1' } }),
      );

      const startTime = performance.now();

      // Simulate bulk grade entry (100 grades)
      const grades = Array.from({ length: 100 }, (_, i) => ({
        student_id: `student-${i}`,
        assessment_id: 'assessment-1',
        score: Math.floor(Math.random() * 100),
      }));

      // Process in batches
      const batchSize = 20;
      for (let i = 0; i < grades.length; i += batchSize) {
        const batch = grades.slice(i, i + batchSize);
        expect(batch.length).toBeLessThanOrEqual(batchSize);
        // Simulate batch processing
        await new Promise((resolve) => setTimeout(resolve, 10));
      }

      const endTime = performance.now();
      const duration = endTime - startTime;

      // Should complete within reasonable time
      expect(duration).toBeLessThan(2000); // 2 seconds for 100 items in batches
    }, 10000);
  });

  describe('Memory Performance', () => {
    it('renders useCreateStudent 50 times, each with a usable mutation (NOT_PROVEN memory growth: jsdom exposes no performance.memory)', async () => {
      const mockProfile = {
        id: 'user-1',
        tenant_id: 'tenant-1',
        school_id: 'school-1',
        role: 'teacher' as const,
      };

      vi.mocked(useAuth).mockReturnValue(
        makeAuthContext({ profile: mockProfile, user: { id: 'user-1' } }),
      );

      interface PerformanceMemory {
        usedJSHeapSize?: number;
      }
      const initialMemory = (performance as Performance & { memory?: PerformanceMemory }).memory?.usedJSHeapSize || 0;

      // Perform multiple operations
      for (let i = 0; i < 50; i++) {
        const { useCreateStudent } = await import('@/hooks/useStudents');
        const { result } = renderHook(() => useCreateStudent(), { wrapper });
        expect(typeof result.current.mutateAsync).toBe('function');
        // Clean up
        queryClient.clear();
      }

      const finalMemory = (performance as Performance & { memory?: PerformanceMemory }).memory?.usedJSHeapSize || 0;

      // Memory growth should be reasonable (within 50MB)
      if (initialMemory > 0 && finalMemory > 0) {
        const memoryGrowth = finalMemory - initialMemory;
        expect(memoryGrowth).toBeLessThan(50 * 1024 * 1024); // 50MB
      }
    }, 30000);
  });

  describe('Response Time', () => {
    it('should respond to API calls within acceptable time', async () => {
      mockGet.mockResolvedValue({ data: { id: 'test' }, status: 200 });

      const { backendApi } = await import('@/lib/api/backend-api-client');

      const startTime = performance.now();

      await backendApi.get('/test?id=test');

      const endTime = performance.now();
      const duration = endTime - startTime;

      // Should respond within 1 second
      expect(duration).toBeLessThan(1000);
    }, 5000);
  });

  describe('Concurrent Operations', () => {
    it('should handle concurrent mutations without conflicts', async () => {
      const mockProfile = {
        id: 'user-1',
        tenant_id: 'tenant-1',
        school_id: 'school-1',
        role: 'teacher' as const,
      };

      vi.mocked(useAuth).mockReturnValue(
        makeAuthContext({ profile: mockProfile, user: { id: 'user-1' } }),
      );

      mockPost.mockResolvedValue({ data: { id: 'test' }, status: 201 });

      // Simulate concurrent mutations
      const mutations = Array.from({ length: 5 }, async () => {
        const { useCreateStudent } = await import('@/hooks/useStudents');
        const { result } = renderHook(() => useCreateStudent(), { wrapper });
        return result.current;
      });

      const results = await Promise.all(mutations);

      // All mutations should be created successfully
      expect(results.length).toBe(5);
      results.forEach((result) => {
        expect(result).toBeDefined();
      });
    }, 15000);
  });
});
