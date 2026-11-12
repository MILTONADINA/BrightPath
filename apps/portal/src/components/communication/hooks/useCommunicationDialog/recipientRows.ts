/**
 * Narrow the untyped recipient rows returned by the communication recipient
 * queries into the dialog's recipient shapes. Only the fields the dialog reads
 * are kept; a non-string value is treated as absent.
 */
import type { ParentRecipient, StaffRecipient, StudentRecipient } from "./types";

type Row = Record<string, unknown>;

const str = (value: unknown): string | null => (typeof value === "string" ? value : null);

export function toStudentRecipients(rows: Row[] | undefined): StudentRecipient[] | undefined {
  return rows?.map((row) => ({
    id: str(row.id) ?? "",
    recipient_id: str(row.recipient_id),
    full_name: str(row.full_name),
    admission_number: str(row.admission_number),
  }));
}

export function toParentRecipients(rows: Row[] | undefined): ParentRecipient[] | undefined {
  return rows?.map((row) => ({
    recipient_id: str(row.recipient_id),
    full_name: str(row.full_name),
    email: str(row.email),
    phone: str(row.phone),
  }));
}

export function toStaffRecipients(rows: Row[] | undefined): StaffRecipient[] | undefined {
  return rows?.map((row) => ({
    id: str(row.id) ?? "",
    recipient_id: str(row.recipient_id),
    full_name: str(row.full_name),
    staff_number: str(row.staff_number),
  }));
}
