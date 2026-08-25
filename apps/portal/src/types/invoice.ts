export interface Invoice {
  id: string;
  invoice_number: string;
  student_id: string;
  term_id: string;
  total_amount: string;
  paid_amount: string;
  currency: string | null;
  status: "pending" | "partial" | "paid" | "overdue" | "draft" | "cancelled";
  due_date: string | null;
  created_at: string;
  updated_at: string;
  created_by: string | null;
  notes: string | null;
  last_reminder_sent_at: string | null;
  reminder_count: number;
}
