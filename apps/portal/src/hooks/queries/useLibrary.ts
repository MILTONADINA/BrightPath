/**
 * React Query Hooks for Library Management - with authorization
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import * as libraryApi from '@/lib/api/library';
import { useAuth } from '@/contexts/AuthContext';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';

export type { LibraryBook, LibraryBorrowing } from '@/lib/api/library';

// Book Queries
export function useLibraryBooks(filters?: { category?: string; search?: string; available?: boolean }) {
  return useQuery({ queryKey: ['library-books', filters], queryFn: () => libraryApi.fetchBooks(filters) });
}

export function useLibraryBook(id: string) {
  return useQuery({ queryKey: ['library-books', id], queryFn: () => libraryApi.fetchBookById(id), enabled: !!id });
}

export function useLibraryCategories() {
  return useQuery({ queryKey: ['library-categories'], queryFn: libraryApi.fetchCategories });
}

// Borrowing Queries
export function useLibraryBorrowings(filters?: { studentId?: string; status?: 'active' | 'returned' | 'overdue' }) {
  const apiFilters = filters
    ? {
        ...filters,
        status: filters.status === 'active' ? 'borrowed' as const : filters.status,
      }
    : undefined;
  return useQuery({ queryKey: ['library-borrowings', filters], queryFn: () => libraryApi.fetchBorrowings(apiFilters) });
}

export function useOverdueBooks() {
  return useQuery({ queryKey: ['library-overdue'], queryFn: libraryApi.fetchOverdueBooks });
}

export function useLibraryStats() {
  return useQuery({ queryKey: ['library-stats'], queryFn: libraryApi.getLibraryStats });
}

// Mutations
export function useAddBook() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (book: Parameters<typeof libraryApi.addBook>[0]) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "library_books");
      const result = await libraryApi.addBook(book);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "library_book.added", entityType: "library_book", entityId: result?.id, details: { title: book.title } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['library-books'] }); toast.success('Book added'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to add book'); },
  });
}

export function useUpdateBook() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<libraryApi.LibraryBook> }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "library_books", id);
      const result = await libraryApi.updateBook(id, data);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "library_book.updated", entityType: "library_book", entityId: id, details: { updates: Object.keys(data) } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['library-books'] }); toast.success('Book updated'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to update'); },
  });
}

export function useBorrowBook() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (borrowing: Parameters<typeof libraryApi.borrowBook>[0]) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "library_borrowings");
      const result = await libraryApi.borrowBook(borrowing);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "library_book.borrowed", entityType: "library_borrowing", entityId: result?.id, details: { bookId: borrowing.book_id, studentId: borrowing.student_id } });
      return result;
    },
    // R68: also refresh stat cards — a new loan changes Active Loans / Active
    // Borrowers on the librarian dashboard (['library-stats']).
    onSuccess: async () => { await Promise.all([queryClient.invalidateQueries({ queryKey: ['library-books'] }), queryClient.invalidateQueries({ queryKey: ['library-borrowings'] }), queryClient.invalidateQueries({ queryKey: ['library-stats'] })]); toast.success('Book borrowed'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to borrow'); },
  });
}

export function useReturnBook() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (borrowingId: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "library_borrowings", borrowingId);
      const result = await libraryApi.returnBook(borrowingId);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "library_book.returned", entityType: "library_borrowing", entityId: borrowingId, details: { returned: true } });
      return result;
    },
    // R68: also refresh the Overdue tab + stat cards — a return removes the row
    // from ['library-overdue'] and decrements Active Loans / Overdue Items.
    onSuccess: async () => { await Promise.all([queryClient.invalidateQueries({ queryKey: ['library-books'] }), queryClient.invalidateQueries({ queryKey: ['library-borrowings'] }), queryClient.invalidateQueries({ queryKey: ['library-overdue'] }), queryClient.invalidateQueries({ queryKey: ['library-stats'] })]); toast.success('Book returned'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to return'); },
  });
}

export function useRenewBook() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (borrowingId: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "library_borrowings", borrowingId);
      const result = await libraryApi.renewBorrowing(borrowingId);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "library_borrowing.renewed", entityType: "library_borrowing", entityId: borrowingId, details: { renewed: true } });
      return result;
    },
    // R68: a renewal extends the due date, so it can clear an overdue row and
    // shifts the Overdue Items stat — refresh ['library-overdue'] + ['library-stats'].
    onSuccess: async () => { await Promise.all([queryClient.invalidateQueries({ queryKey: ['library-borrowings'] }), queryClient.invalidateQueries({ queryKey: ['library-overdue'] }), queryClient.invalidateQueries({ queryKey: ['library-stats'] })]); toast.success('Borrowing renewed'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to renew'); },
  });
}
