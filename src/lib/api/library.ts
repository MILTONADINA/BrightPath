/**
 * Library Management API Service
 * 
 * Handles library inventory and borrowing operations
 */

import { supabase } from '@/integrations/supabase/client';

export interface LibraryBook {
    id: string;
    tenant_id: string;
    organization_id: string;
    title: string;
    author?: string | null;
    isbn?: string | null;
    publisher?: string | null;
    publication_year?: number | null;
    edition?: string | null;
    category: 'textbook' | 'fiction' | 'non_fiction' | 'reference' | 'periodical' | 'multimedia';
    subject?: string | null;
    language: string;
    total_copies: number;
    available_copies: number;
    shelf_location?: string | null;
    condition: 'excellent' | 'good' | 'fair' | 'poor' | 'damaged';
    purchase_date?: string | null;
    purchase_price?: number | null;
    is_active: boolean;
    cover_image_url?: string | null;
    notes?: string | null;
    created_at: string;
    updated_at: string;
}

export interface LibraryBorrowing {
    id: string;
    tenant_id: string;
    book_id: string;
    borrower_type: 'student' | 'staff';
    borrower_id: string;
    borrowed_date: string;
    due_date: string;
    returned_date?: string | null;
    status: 'borrowed' | 'returned' | 'overdue' | 'lost';
    condition_at_return?: string | null;
    fine_amount: number;
    fine_paid: boolean;
    notes?: string | null;
    issued_by: string;
    returned_to?: string | null;
    created_at: string;
    updated_at: string;
}

/**
 * Add book to inventory
 */
export async function addBook(
    input: Omit<LibraryBook, 'id' | 'tenant_id' | 'created_at' | 'updated_at'>
) {
    const { data, error } = await supabase
        .from('library_books')
        .insert(input)
        .select()
        .single();

    if (error) throw error;
    return data as LibraryBook;
}

/**
 * Search books
 */
export async function searchBooks(params: {
    query?: string;
    category?: string;
    organizationId?: string;
    availableOnly?: boolean;
}) {
    let query = supabase
        .from('library_books')
        .select('*')
        .eq('is_active', true);

    if (params.organizationId) {
        query = query.eq('organization_id', params.organizationId);
    }

    if (params.category) {
        query = query.eq('category', params.category);
    }

    if (params.query) {
        query = query.or(`title.ilike.%${params.query}%,author.ilike.%${params.query}%,isbn.eq.${params.query}`);
    }

    if (params.availableOnly) {
        query = query.gt('available_copies', 0);
    }

    query = query.order('title');

    const { data, error } = await query;
    if (error) throw error;
    return data as LibraryBook[];
}

/**
 * Borrow book
 */
export async function borrowBook(
    bookId: string,
    borrowerType: 'student' | 'staff',
    borrowerId: string,
    dueDate: string,
    issuedBy: string
) {
    // Check if book is available
    const { data: book } = await supabase
        .from('library_books')
        .select('available_copies')
        .eq('id', bookId)
        .single();

    if (!book || book.available_copies <= 0) {
        throw new Error('Book is not available');
    }

    // Create borrowing record
    const { data, error } = await supabase
        .from('library_borrowings')
        .insert({
            book_id: bookId,
            borrower_type: borrowerType,
            borrower_id: borrowerId,
            borrowed_date: new Date().toISOString().split('T')[0],
            due_date: dueDate,
            status: 'borrowed',
            fine_amount: 0,
            fine_paid: false,
            issued_by: issuedBy,
        })
        .select()
        .single();

    if (error) throw error;

    // Decrease available copies
    await supabase
        .from('library_books')
        .update({ available_copies: book.available_copies - 1 })
        .eq('id', bookId);

    return data as LibraryBorrowing;
}

/**
 * Return book
 */
export async function returnBook(
    borrowingId: string,
    condition: LibraryBorrowing['condition_at_return'],
    returnedTo: string
) {
    // Get borrowing record
    const { data: borrowing } = await supabase
        .from('library_borrowings')
        .select('*')
        .eq('id', borrowingId)
        .single();

    if (!borrowing) throw new Error('Borrowing record not found');

    // Calculate fine if overdue
    const today = new Date();
    const dueDate = new Date(borrowing.due_date);
    let fine = 0;

    if (today > dueDate) {
        const daysOverdue = Math.ceil((today.getTime() - dueDate.getTime()) / (1000 * 60 * 60 * 24));
        fine = daysOverdue * 10; // KES 10 per day
    }

    // Update borrowing record
    const { data, error } = await supabase
        .from('library_borrowings')
        .update({
            returned_date: new Date().toISOString().split('T')[0],
            status: 'returned',
            condition_at_return: condition,
            fine_amount: fine,
            returned_to: returnedTo,
        })
        .eq('id', borrowingId)
        .select()
        .single();

    if (error) throw error;

    // Increase available copies
    const { data: book } = await supabase
        .from('library_books')
        .select('available_copies')
        .eq('id', borrowing.book_id)
        .single();

    if (book) {
        await supabase
            .from('library_books')
            .update({ available_copies: book.available_copies + 1 })
            .eq('id', borrowing.book_id);
    }

    return data as LibraryBorrowing;
}

/**
 * Get borrowing history
 */
export async function getBorrowingHistory(params: {
    borrowerType?: 'student' | 'staff';
    borrowerId?: string;
    status?: LibraryBorrowing['status'];
}) {
    let query = supabase
        .from('library_borrowings')
        .select(`
      *,
      library_books (
        title,
        author,
        isbn
      )
    `)
        .order('borrowed_date', { ascending: false });

    if (params.borrowerType) {
        query = query.eq('borrower_type', params.borrowerType);
    }

    if (params.borrowerId) {
        query = query.eq('borrower_id', params.borrowerId);
    }

    if (params.status) {
        query = query.eq('status', params.status);
    }

    const { data, error } = await query;
    if (error) throw error;
    return data;
}

/**
 * Get overdue books
 */
export async function getOverdueBooks() {
    const today = new Date().toISOString().split('T')[0];

    const { data, error } = await supabase
        .from('library_borrowings')
        .select(`
      *,
      library_books (
        title,
        author
      )
    `)
        .eq('status', 'borrowed')
        .lt('due_date', today);

    if (error) throw error;
    return data;
}
