import * as z from "zod";
import { isExactMoney, normalizeExactMoney } from "@/lib/exact-money";

export interface _BookInsertInput {
  title: string;
  author: string;
  isbn?: string;
  category: string;
  publisher?: string;
  publication_year?: number;
  total_copies: number;
  available_copies: number;
  /** Exact decimal string — maps to CreateBookDto.purchase_price. */
  price?: string;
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
  // INV-MONEY-002: this maps to CreateBookDto.purchase_price, a @db.Decimal
  // column guarded by @IsExactMoney — the wire value must be an exact decimal
  // STRING, and a JSON number is rejected outright. The input already holds
  // the user's typed text, so normalise those digits instead of parsing them
  // into a float; a value that cannot be stored exactly at 2dp fails the
  // field rather than being silently rounded.
  price: z.preprocess(
    (v) => {
      if (v === "" || v === null || v === undefined) return undefined;
      // Keep the raw value when it cannot be normalised so the string schema
      // reports it as invalid instead of dropping the price.
      return normalizeExactMoney(v) ?? v;
    },
    z
      .string()
      .refine(isExactMoney, {
        message: "Enter a price with at most 2 decimal places",
      })
      .optional(),
  ),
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
