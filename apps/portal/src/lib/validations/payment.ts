import { z } from "zod";

export const invoiceSchema = z.object({
  student_id: z
    .string()
    .uuid("Invalid student selection"),
  
  title: z
    .string()
    .trim()
    .min(3, "Title must be at least 3 characters")
    .max(200, "Title must be less than 200 characters"),
  
  description: z
    .string()
    .trim()
    .max(1000, "Description must be less than 1000 characters")
    .optional()
    .or(z.literal("")),
  
  total_amount: z
    .number()
    .positive("Amount must be greater than 0")
    .max(10000000, "Amount cannot exceed 10,000,000")
    .refine((val) => Number.isFinite(val) && val > 0, "Invalid amount"),
  
  due_date: z
    .date()
    .min(new Date(), "Due date must be in the future"),
  
  category: z
    .enum(["tuition", "exam", "uniform", "transport", "boarding", "other"], {
      errorMap: () => ({ message: "Please select a valid category" }),
    }),
});

export const paymentSchema = z.object({
  invoice_id: z
    .string()
    .uuid("Invalid invoice selection"),
  
  amount: z
    .number()
    .positive("Amount must be greater than 0")
    .max(10000000, "Amount cannot exceed 10,000,000")
    .refine((val) => Number.isFinite(val) && val > 0, "Invalid amount"),
  
  payment_method: z
    .enum(["cash", "bank_transfer", "mobile_money", "card", "cheque"], {
      errorMap: () => ({ message: "Please select a valid payment method" }),
    }),
  
  reference_number: z
    .string()
    .trim()
    .min(3, "Reference number must be at least 3 characters")
    .max(100, "Reference number must be less than 100 characters")
    .regex(/^[A-Z0-9-/]+$/, "Reference number can only contain uppercase letters, numbers, hyphens, and slashes")
    .optional()
    .or(z.literal("")),
  
  notes: z
    .string()
    .trim()
    .max(500, "Notes must be less than 500 characters")
    .optional()
    .or(z.literal("")),
});

export const mpesaPaymentSchema = z.object({
  phone: z
    .string()
    .trim()
    .regex(/^254[0-9]{9}$/, "Phone must be in format 2547XXXXXXXX"),
  
  amount: z
    .number()
    .min(1, "Minimum amount is 1 KES")
    .max(300000, "Maximum amount is 300,000 KES")
    .refine((val) => Number.isFinite(val) && val > 0, "Invalid amount"),
  
  invoice_id: z
    .string()
    .uuid("Invalid invoice ID"),
  
  account_reference: z
    .string()
    .trim()
    .min(1, "Account reference is required")
    .max(50, "Account reference must be less than 50 characters")
    .regex(/^[A-Z0-9-/]+$/, "Account reference can only contain uppercase letters, numbers, hyphens, and slashes"),
});

export type InvoiceFormData = z.infer<typeof invoiceSchema>;
export type PaymentFormData = z.infer<typeof paymentSchema>;
export type MpesaPaymentData = z.infer<typeof mpesaPaymentSchema>;
