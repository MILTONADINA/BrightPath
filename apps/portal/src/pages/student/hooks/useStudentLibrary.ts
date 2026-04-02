/**
 * useStudentLibrary - State management and API calls for the Student Library page
 */

import { useState, useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useLibraryBooks } from "@/hooks/useLibrary";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { studentPortalService } from "@/lib/api/student-portal";
import { isPast, differenceInDays, format } from "date-fns";
import { toast } from "sonner";

export type {
  LibraryBook,
  BorrowedBook,
  BookWithDetails,
  DueStatus,
  BorrowedStats,
  LibraryTab,
} from "./useStudentLibrary.types";

import type { BookWithDetails, BorrowedBook, BorrowedStats, DueStatus, LibraryTab } from "./useStudentLibrary.types";

// ─── Hook ────────────────────────────────────────────────────────────────────

export function useStudentLibrary() {
  const { profile, user } = useAuth();
  const _queryClient = useQueryClient();

  // UI state
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [resourceTypeFilter, setResourceTypeFilter] = useState<string>("all");
  const [selectedBook, setSelectedBook] = useState<BookWithDetails | null>(null);
  const [detailDialogOpen, setDetailDialogOpen] = useState(false);
  const [resourceViewerOpen, setResourceViewerOpen] = useState(false);
  const [viewingResource, setViewingResource] = useState<BookWithDetails | null>(null);
  const [activeTab, setActiveTab] = useState<LibraryTab>("browse");

  // Fetch all books using existing hook
  const { data: books, isLoading: loadingBooks } = useLibraryBooks();

  // Fetch student ID
  const { data: studentData } = useQuery({
    queryKey: ["student-id", user?.id],
    queryFn: async () => {
      if (!user?.id) return null;
      return studentPortalService.getStudentProfile(user.id);
    },
    enabled: !!user?.id,
  });

  const studentId = studentData?.id;

  // Fetch borrowed books
  const { data: borrowedBooks, isLoading: loadingBorrowed } = useQuery({
    queryKey: ["student-borrowed-books", studentId],
    queryFn: async () => {
      if (!studentId || !profile?.tenant_id) return [];

      const transactions = await studentPortalService.getBorrowedBooks(studentId, profile.tenant_id);

      const withBooks = await Promise.all(
        transactions.map(async (transaction) => {
          const { data: bookData } = await studentPortalService.getBookDetails(transaction.book_id);
          return { ...transaction, book: bookData } as BorrowedBook;
        })
      );

      return withBooks;
    },
    enabled: !!studentId && !!profile?.tenant_id,
  });

  const trackAccess = useMutation({
    mutationFn: async (_data: { resourceId: string; resourceType: string }) => {
      toast.info("Resource access tracked");
    },
  });

  // Transform books to add availability and digital flags
  const booksWithDetails = useMemo(() => {
    if (!books) return [];
    return books.map((book) => ({
      ...book,
      is_available: (book.available_copies || book.copies_available || 0) > 0,
      is_digital:
        !!book.resource_url ||
        book.resource_type === "ebook" ||
        book.resource_type === "pdf" ||
        book.resource_type === "video",
    })) as BookWithDetails[];
  }, [books]);

  const physicalBooks = useMemo(() => {
    return booksWithDetails.filter((b) => !b.is_digital);
  }, [booksWithDetails]);

  const digitalResources = useMemo(() => {
    return booksWithDetails.filter((b) => b.is_digital);
  }, [booksWithDetails]);

  const categories = useMemo(() => {
    if (!booksWithDetails) return [];
    const cats = [
      ...new Set(booksWithDetails.map((b) => b.category).filter(Boolean)),
    ];
    return cats.sort();
  }, [booksWithDetails]);

  // Filter books
  const filteredBooks = useMemo(() => {
    const booksToFilter =
      activeTab === "digital" ? digitalResources : physicalBooks;

    return booksToFilter.filter((book) => {
      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        const titleMatch = book.title.toLowerCase().includes(query);
        const authorMatch =
          book.author?.toLowerCase().includes(query) ||
          book.authors?.some((a) => a.toLowerCase().includes(query));
        const isbnMatch = book.isbn?.toLowerCase().includes(query);
        if (!titleMatch && !authorMatch && !isbnMatch) return false;
      }

      if (categoryFilter !== "all" && book.category !== categoryFilter) {
        return false;
      }

      if (activeTab === "digital" && resourceTypeFilter !== "all") {
        if (book.resource_type !== resourceTypeFilter) return false;
      }

      return true;
    });
  }, [
    physicalBooks,
    digitalResources,
    activeTab,
    searchQuery,
    categoryFilter,
    resourceTypeFilter,
  ]);

  const openBookDetail = (book: BookWithDetails) => {
    setSelectedBook(book);
    setDetailDialogOpen(true);
  };

  const openResource = (book: BookWithDetails) => {
    setViewingResource(book);
    setResourceViewerOpen(true);
    trackAccess.mutate({
      resourceId: book.id,
      resourceType: book.resource_type || "unknown",
    });
  };

  const borrowedStats = useMemo((): BorrowedStats => {
    if (!borrowedBooks) return { total: 0, overdue: 0, totalFines: 0 };
    return {
      total: borrowedBooks.length,
      overdue: borrowedBooks.filter((b) => isPast(new Date(b.due_date))).length,
      totalFines: borrowedBooks.reduce((sum, b) => sum + (b.fine_amount || 0), 0),
    };
  }, [borrowedBooks]);

  return {
    searchQuery, setSearchQuery,
    categoryFilter, setCategoryFilter,
    resourceTypeFilter, setResourceTypeFilter,
    selectedBook, detailDialogOpen, setDetailDialogOpen,
    resourceViewerOpen, setResourceViewerOpen, viewingResource,
    activeTab, setActiveTab,
    filteredBooks, digitalResources, borrowedBooks, categories, borrowedStats,
    isLoading: loadingBooks || loadingBorrowed,
    openBookDetail, openResource, getDueStatus,
  };
}

/** Pure utility — compute due-date status for a borrowed book */
export function getDueStatus(dueDate: string): DueStatus {
  const due = new Date(dueDate);
  const now = new Date();
  const diff = differenceInDays(due, now);

  if (isPast(due)) {
    return { text: `Overdue by ${Math.abs(diff)} days`, variant: "destructive", urgent: true };
  }
  if (diff === 0) {
    return { text: "Due today", variant: "secondary", urgent: true };
  }
  if (diff <= 3) {
    return { text: `Due in ${diff} days`, variant: "secondary", urgent: true };
  }
  return { text: format(due, "MMM d, yyyy"), variant: "outline", urgent: false };
}
