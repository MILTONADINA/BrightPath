import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

export interface LibraryBook {
  id: string;
  tenant_id: string;
  school_id: string;
  isbn?: string;
  title: string;
  author: string;
  publisher?: string;
  publication_year?: number;
  category: string;
  total_copies: number;
  available_copies: number;
  location?: string;
  description?: string;
  cover_url?: string;
  created_at: string;
  updated_at: string;
}

export interface LibraryTransaction {
  id: string;
  tenant_id: string;
  book_id: string;
  student_id: string;
  issued_by?: string;
  returned_by?: string;
  issue_date: string;
  due_date: string;
  return_date?: string;
  status: "issued" | "returned" | "overdue" | "lost";
  fine_amount?: number;
  notes?: string;
  created_at: string;
  updated_at: string;
}

export function useLibraryBooks() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["library-books", profile?.tenant_id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("library_books")
        .select(`
          id,
          tenant_id,
          school_id,
          isbn,
          title,
          author,
          publisher,
          publication_year,
          category,
          total_copies,
          available_copies,
          location,
          description,
          cover_url,
          created_at,
          updated_at
        `)
        .eq("tenant_id", profile?.tenant_id)
        .order("title")
        .limit(1000);

      if (error) throw error;
      return data as LibraryBook[];
    },
    enabled: !!profile?.tenant_id,
  });
}

export function useAddBook() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (book: Omit<LibraryBook, "id" | "tenant_id" | "created_at" | "updated_at">) => {
      const { data, error } = await supabase
        .from("library_books")
        .insert({
          ...book,
          tenant_id: profile?.tenant_id,
        })
        .select()
        .maybeSingle();

      if (error) throw error;
      if (!data) throw new Error("Failed to add book");
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["library-books"] });
      toast.success("Book added successfully");
    },
    onError: (error) => {
      const { getErrorMessage } = require('@/lib/error-types');
      toast.error(getErrorMessage(error));
    },
  });
}

export function useUpdateBook() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...updates }: Partial<LibraryBook> & { id: string }) => {
      const { data, error } = await supabase
        .from("library_books")
        .update(updates)
        .eq("id", id)
        .select()
        .maybeSingle();

      if (error) throw error;
      if (!data) throw new Error("Book not found");
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["library-books"] });
      toast.success("Book updated successfully");
    },
    onError: (error) => {
      const { getErrorMessage } = require('@/lib/error-types');
      toast.error(getErrorMessage(error));
    },
  });
}

export function useDeleteBook() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("library_books")
        .delete()
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["library-books"] });
      toast.success("Book deleted successfully");
    },
    onError: (error) => {
      const { getErrorMessage } = require('@/lib/error-types');
      toast.error(getErrorMessage(error));
    },
  });
}

export function useLibraryTransactions() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["library-transactions", profile?.tenant_id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("library_transactions")
        .select(`
          *,
          book:library_books(*),
          student:students(
            *,
            profile:profiles(*)
          )
        `)
        .eq("tenant_id", profile?.tenant_id)
        .order("issue_date", { ascending: false });

      if (error) throw error;
      return data;
    },
    enabled: !!profile?.tenant_id,
  });
}

export function useIssueBook() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({
      bookId,
      studentId,
      dueDate,
      notes,
    }: {
      bookId: string;
      studentId: string;
      dueDate: string;
      notes?: string;
    }) => {
      // Start transaction - reduce available copies
      const { data: book, error: fetchError } = await supabase
        .from("library_books")
        .select("available_copies")
        .eq("id", bookId)
        .maybeSingle();

      if (fetchError) throw fetchError;
      if (!book || book.available_copies <= 0) {
        throw new Error("Book not available");
      }

      // Create transaction
      const { data, error: insertError } = await supabase
        .from("library_transactions")
        .insert({
          tenant_id: profile?.tenant_id,
          book_id: bookId,
          student_id: studentId,
          issued_by: profile?.id,
          due_date: dueDate,
          notes,
          status: "issued",
        })
        .select()
        .maybeSingle();

      if (insertError) throw insertError;
      if (!data) throw new Error("Failed to create transaction");

      // Update available copies
      const { error: updateError } = await supabase
        .from("library_books")
        .update({ available_copies: book.available_copies - 1 })
        .eq("id", bookId);

      if (updateError) throw updateError;

      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["library-transactions"] });
      queryClient.invalidateQueries({ queryKey: ["library-books"] });
      toast.success("Book issued successfully");
    },
    onError: (error) => {
      const { getErrorMessage } = require('@/lib/error-types');
      toast.error(getErrorMessage(error));
    },
  });
}

export function useReturnBook() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({
      transactionId,
      fineAmount,
      notes,
    }: {
      transactionId: string;
      fineAmount?: number;
      notes?: string;
    }) => {
      // Get transaction details
      const { data: transaction, error: fetchError } = await supabase
        .from("library_transactions")
        .select("book_id, status")
        .eq("id", transactionId)
        .maybeSingle();

      if (fetchError) throw fetchError;
      if (!transaction || transaction.status !== "issued") {
        throw new Error("Invalid transaction");
      }

      // Update transaction
      const { error: updateError } = await supabase
        .from("library_transactions")
        .update({
          return_date: new Date().toISOString(),
          returned_by: profile?.id,
          status: "returned",
          fine_amount: fineAmount || 0,
          notes,
        })
        .eq("id", transactionId);

      if (updateError) throw updateError;

      // Increment available copies
      const { data: book } = await supabase
        .from("library_books")
        .select("available_copies")
        .eq("id", transaction.book_id)
        .maybeSingle();

      if (book) {
        await supabase
          .from("library_books")
          .update({ available_copies: book.available_copies + 1 })
          .eq("id", transaction.book_id);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["library-transactions"] });
      queryClient.invalidateQueries({ queryKey: ["library-books"] });
      toast.success("Book returned successfully");
    },
    onError: (error) => {
      const { getErrorMessage } = require('@/lib/error-types');
      toast.error(getErrorMessage(error));
    },
  });
}
