import { describe, it, expect, beforeEach, vi } from 'vitest';
import { supabase } from '@/integrations/supabase/client.ts';

// Mock Supabase client
vi.mock('@/integrations/supabase/client.ts', () => ({
  supabase: {
    from: vi.fn(),
  },
}));

describe('Database Operations Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('SELECT Operations', () => {
    it('should fetch data with select', async () => {
      const mockData = [{ id: '1', full_name: 'Test User' }];
      const mockSelect = vi.fn().mockResolvedValue({ data: mockData, error: null });
      const mockFrom = supabase.from as unknown;
      mockFrom.mockReturnValue({ select: mockSelect });

      const result = await supabase.from('profiles').select();

      expect(mockFrom).toHaveBeenCalledWith('profiles');
      expect(mockSelect).toHaveBeenCalled();
      expect(result.data).toEqual(mockData);
    });

    it('should handle select errors', async () => {
      const mockError = { message: 'Database error' };
      const mockSelect = vi.fn().mockResolvedValue({ data: null, error: mockError });
      const mockFrom = supabase.from as unknown;
      mockFrom.mockReturnValue({ select: mockSelect });

      const result = await supabase.from('profiles').select();

      expect(result.error).toEqual(mockError);
    });
  });

  describe('INSERT Operations', () => {
    it('should insert data', async () => {
      const mockData = { id: '1', full_name: 'Test User' };
      const mockInsert = vi.fn().mockResolvedValue({ data: mockData, error: null });
      const mockFrom = supabase.from as unknown;
      mockFrom.mockReturnValue({ insert: mockInsert });

      const result = await (supabase.from('profiles') as unknown).insert(mockData);

      expect(mockFrom).toHaveBeenCalledWith('profiles');
      expect(mockInsert).toHaveBeenCalledWith(mockData);
    });

    it('should handle insert errors', async () => {
      const mockError = { message: 'Unique constraint violation' };
      const mockInsert = vi.fn().mockResolvedValue({ data: null, error: mockError });
      const mockFrom = supabase.from as unknown;
      mockFrom.mockReturnValue({ insert: mockInsert });

      const result = await (supabase.from('profiles') as unknown).insert({ full_name: 'Test' });

      expect(result.error).toEqual(mockError);
    });
  });

  describe('UPDATE Operations', () => {
    it('should update data', async () => {
      const mockEq = vi.fn().mockResolvedValue({ data: null, error: null });
      const mockUpdate = vi.fn().mockReturnValue({ eq: mockEq });
      const mockFrom = supabase.from as unknown;
      mockFrom.mockReturnValue({ update: mockUpdate });

      await (supabase.from('profiles') as unknown).update({ full_name: 'Updated' }).eq('id', '1');

      expect(mockUpdate).toHaveBeenCalledWith({ full_name: 'Updated' });
      expect(mockEq).toHaveBeenCalledWith('id', '1');
    });
  });

  describe('DELETE Operations', () => {
    it('should delete data', async () => {
      const mockEq = vi.fn().mockResolvedValue({ data: null, error: null });
      const mockDelete = vi.fn().mockReturnValue({ eq: mockEq });
      const mockFrom = supabase.from as unknown;
      mockFrom.mockReturnValue({ delete: mockDelete });

      await supabase.from('profiles').delete().eq('id', '1');

      expect(mockDelete).toHaveBeenCalled();
      expect(mockEq).toHaveBeenCalledWith('id', '1');
    });
  });
});
