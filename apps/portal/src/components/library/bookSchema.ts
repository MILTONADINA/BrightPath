import * as z from "zod";

export interface _BookInsertInput {
  title: string;
  author: string;
  isbn?: string;
  category: string;
  publisher?: string;
  publication_year?: number;
  total_copies: number;
  available_copies: number;
  price?: number;
  location?: string;
  description?: string;
  school_id: string;
  created_by?: string;
}

export const bookSchema = z.object({
  title: z.string().min(1, "Title is required"),
  author: z.string().min(1, "Author is required"),
  isbn: z.string().optional(),
  category: z.string().min(1, "Category is required"),
  publisher: z.string().optional(),
  publication_year: z.string().transform((val) => (val ? parseInt(val, 10) : undefined)).optional(),
  total_copies: z.string().min(1, "Quantity is required").transform((val) => parseInt(val, 10)),
  price: z.string().transform((val) => (val ? parseFloat(val) : undefined)).optional(),
  location: z.string().optional(),
  description: z.string().optional(),
});

export const BOOK_CATEGORIES = [
  "Textbook",
  "Literature",
  "Science",
  "History",
  "Geography",
  "Mathematics",
  "Language",
  "Reference",
  "Fiction",
  "Non-Fiction",
];
