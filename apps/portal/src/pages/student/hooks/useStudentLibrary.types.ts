/**
 * Types for Student Library feature
 */

export interface LibraryBook {
  id: string;
  tenant_id: string;
  school_id?: string;
  isbn?: string | null;
  title: string;
  author?: string;
  authors?: string[] | null;
  publisher?: string | null;
  publication_year?: number | null;
  category?: string | null;
  total_copies?: number;
  available_copies?: number;
  copies_total?: number | null;
  copies_available?: number | null;
  location?: string | null;
  description?: string | null;
  cover_url?: string | null;
  subject?: string | null;
  resource_type?: string | null;
  resource_url?: string | null;
}

export interface BorrowedBook {
  id: string;
  book_id: string;
  student_id: string;
  issue_date: string;
  due_date: string;
  return_date?: string | null;
  status: string;
  fine_amount?: string | null;
  book?: LibraryBook;
}

export interface BookWithDetails extends LibraryBook {
  is_available: boolean;
  is_digital: boolean;
}

export interface DueStatus {
  text: string;
  variant: "destructive" | "secondary" | "outline";
  urgent: boolean;
}

export interface BorrowedStats {
  total: number;
  overdue: number;
  totalFines: string;
}

export type LibraryTab = "browse" | "digital" | "borrowed";
