export interface LibraryBook {
  id: string;
  tenant_id: string;
  school_id: string;
  isbn?: string | null;
  title: string;
  author?: string;
  authors?: string[] | null;
  publisher?: string | null;
  publication_year?: number | null;
  category?: string | null;
  total_copies?: number | null;
  available_copies?: number | null;
  // Handle inconsistent naming in API/DB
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
  fine_amount?: number | null;
  book?: LibraryBook;
}

export interface ResourceAccess {
  resource_id: string;
  resource_type: string;
  accessed_at: string;
}

export interface BookWithDetails extends LibraryBook {
  is_available: boolean;
  is_digital: boolean;
}
