import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { backendApi } from "@/lib/backend-api";
import { useToast } from "@/hooks/use-toast";

// Types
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
  borrowed_at: string;
  due_date: string;
  returned_at?: string;
  fine_amount?: number;
  library_books?: LibraryBook;
}

interface LibraryStats {
  totalBooks: number;
  totalBorrowed: number;
  overdueBorrowings: number;
  pendingFinesCount: number;
  pendingFinesAmount: number;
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
      return data.data as LibraryBook[];
    },
  });
}

export function useLibraryBook(id: string) {
  return useQuery({
    queryKey: ["library-book", id],
    queryFn: async () => {
      const { data } = await backendApi.get(`/library/books/${id}`);
      return data.data as LibraryBook;
    },
    enabled: !!id,
  });
}

export function useCreateBook() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (book: Partial<LibraryBook>) => {
      const { data } = await backendApi.post("/library/books", book);
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["library-books"] });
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

  return useMutation({
    mutationFn: async ({ id, ...data }: Partial<LibraryBook> & { id: string }) => {
      const response = await backendApi.patch(`/library/books/${id}`, data);
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["library-books"] });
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

  return useMutation({
    mutationFn: async (id: string) => {
      await backendApi.delete(`/library/books/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["library-books"] });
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
      return data.data as LibraryBorrowing[];
    },
  });
}

export function useBorrowBook() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (data: {
      bookId: string;
      borrowerId: string;
      borrowerType: 'student' | 'staff';
      dueDate: string;
    }) => {
      const response = await backendApi.post("/library/borrow", data);
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["library-books"] });
      queryClient.invalidateQueries({ queryKey: ["library-borrowings"] });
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

  return useMutation({
    mutationFn: async (borrowingId: string) => {
      const { data } = await backendApi.post(`/library/return/${borrowingId}`);
      return data.data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["library-books"] });
      queryClient.invalidateQueries({ queryKey: ["library-borrowings"] });
      if (data.fineAmount > 0) {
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
      return data.data as LibraryStats;
    },
  });
}

