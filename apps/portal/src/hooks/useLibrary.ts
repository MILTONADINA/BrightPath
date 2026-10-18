import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { backendApi } from "@/lib/backend-api";
import { useToast } from "@/hooks/useToast";
import { useAuth } from "@/contexts/AuthContext";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";
import { compareExactMoney } from "@/lib/exact-money";
import { decodeLibraryReturnMoney } from "@/lib/api/library/return-money";

interface LibraryBook {
  id: string;
  title: string;
  author: string;
  isbn?: string;
  category?: string;
  total_copies: number;
  available_copies: number;
  publisher?: string;
  publication_year?: number;
  /** @db.Decimal + @IsExactMoney — exact decimal STRING, never a number. */
  purchase_price?: string | null;
  location?: string;
  tenant_id: string;
  created_at: string;
  updated_at: string;
}

interface LibraryBorrowing {
  id: string;
  book_id: string;
  borrower_id: string;
  borrower_type: 'student' | 'staff';
  borrowed_date: string;
  due_date: string;
  returned_date?: string | null;
  fine_amount?: string;
  library_books?: LibraryBook;
}

interface LibraryStats {
  totalBooks: number;
  totalBorrowed: number;
  overdueBorrowings: number;
  pendingFinesCount: number;
  pendingFinesAmount: string;
}

// ========== BOOKS ==========
export function useLibraryBooks(filters?: {
  category?: string;
  available?: boolean;
  search?: string;
}) {
  return useQuery({
    queryKey: ["library-books", filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.category) params.append("category", filters.category);
      if (filters?.available !== undefined) params.append("available", String(filters.available));
      if (filters?.search) params.append("search", filters.search);

      const { data } = await backendApi.get(`/library/books?${params}`);
      // Endpoint returns a raw array; tolerate a paginated {data,meta} shape too.
      return (Array.isArray(data) ? data : (data?.data ?? [])) as LibraryBook[];
    },
  });
}

export function useLibraryBook(id: string) {
  return useQuery({
    queryKey: ["library-book", id],
    queryFn: async () => {
      const { data } = await backendApi.get(`/library/books/${id}`);
      // backendApi already unwraps the {success,data} envelope; tolerate both.
      return (data?.data ?? data) as LibraryBook;
    },
    enabled: !!id,
  });
}

export function useCreateBook() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (book: Partial<LibraryBook>) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "create", "library_books");

      const { data } = await backendApi.post("/library/books", book);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "book.created",
        entityType: "library_book",
        entityId: (data?.data ?? data)?.id,
        details: { title: book.title, author: book.author },
      });

      return data?.data ?? data;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["library-books"] });
      toast({ title: "Book added successfully" });
    },
    onError: () => {
      toast({ title: "Failed to add book", variant: "destructive" });
    },
  });
}

export function useUpdateBook() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ id, ...data }: Partial<LibraryBook> & { id: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "update", "library_books", id);

      const response = await backendApi.patch(`/library/books/${id}`, data);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "book.updated",
        entityType: "library_book",
        entityId: id,
        details: { updates: Object.keys(data) },
      });

      return response.data?.data ?? response.data;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["library-books"] });
      toast({ title: "Book updated successfully" });
    },
    onError: () => {
      toast({ title: "Failed to update book", variant: "destructive" });
    },
  });
}

export function useDeleteBook() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "delete", "library_books", id);

      await backendApi.delete(`/library/books/${id}`);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "book.deleted",
        entityType: "library_book",
        entityId: id,
        details: { deleted: true },
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["library-books"] });
      toast({ title: "Book deleted successfully" });
    },
    onError: () => {
      toast({ title: "Failed to delete book", variant: "destructive" });
    },
  });
}

// ========== BORROWINGS ==========
export function useLibraryBorrowings(filters?: {
  borrowerId?: string;
  bookId?: string;
  status?: 'borrowed' | 'returned' | 'overdue';
}) {
  return useQuery({
    queryKey: ["library-borrowings", filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.borrowerId) params.append("borrowerId", filters.borrowerId);
      if (filters?.bookId) params.append("bookId", filters.bookId);
      if (filters?.status) params.append("status", filters.status);

      const { data } = await backendApi.get(`/library/borrowings?${params}`);
      // Endpoint returns a raw array; tolerate a paginated {data,meta} shape too.
      return (Array.isArray(data) ? data : (data?.data ?? [])) as LibraryBorrowing[];
    },
  });
}

export function useBorrowBook() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (data: {
      bookId: string;
      borrowerId: string;
      borrowerType: 'student' | 'staff';
      dueDate: string;
    }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "create", "library_borrowings");

      const response = await backendApi.post("/library/borrow", data);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "book.borrowed",
        entityType: "library_borrowing",
        entityId: (response.data?.data ?? response.data)?.id,
        details: { bookId: data.bookId, borrowerId: data.borrowerId },
      });

      return response.data?.data ?? response.data;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["library-books"] });
      await queryClient.invalidateQueries({ queryKey: ["library-borrowings"] });
      toast({ title: "Book borrowed successfully" });
    },
    onError: () => {
      toast({ title: "Failed to borrow book", variant: "destructive" });
    },
  });
}

export function useReturnBook() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (borrowingId: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "library_borrowings", borrowingId);
      const { data } = await backendApi.post(`/library/return/${borrowingId}`);
      const returned = decodeLibraryReturnMoney<{
        id: string;
        fineAmount: string;
      }>(data?.data ?? data);
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "book.returned",
        entityType: "library_borrowing",
        entityId: borrowingId,
        details: { fineAmount: returned.fineAmount },
      });
      return returned;
    },
    onSuccess: async (data) => {
      await queryClient.invalidateQueries({ queryKey: ["library-books"] });
      await queryClient.invalidateQueries({ queryKey: ["library-borrowings"] });
      if (compareExactMoney(data?.fineAmount, "0.00") === 1) {
        toast({
          title: "Book returned with fine",
          description: `Fine amount: ${data.fineAmount}`
        });
      } else {
        toast({ title: "Book returned successfully" });
      }
    },
    onError: () => {
      toast({ title: "Failed to return book", variant: "destructive" });
    },
  });
}

// ========== STATS ==========
export function useLibraryStats() {
  return useQuery({
    queryKey: ["library-stats"],
    queryFn: async () => {
      const { data } = await backendApi.get("/library/stats");
      // Stats is returned as a plain object; unwrap a paginated/nested shape if present.
      return ((data && typeof data === "object" && "data" in data ? data.data : data) ?? null) as LibraryStats;
    },
  });
}

// ========== ALIASES ==========
// Alias for backwards compatibility
export const useAddBook = useCreateBook;
export const useLibraryTransactions = useLibraryBorrowings;
