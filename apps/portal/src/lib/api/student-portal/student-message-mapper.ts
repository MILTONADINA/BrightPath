export interface RawStudentMessage {
  id: string;
  subject: string;
  body: string;
  created_at: string;
  read_at?: string | null;
  sender?: {
    full_name?: string | null;
    first_name?: string | null;
    last_name?: string | null;
  } | null;
}

export interface StudentMessage {
  id: string;
  subject: string;
  body: string;
  created_at: string;
  read_at?: string | null;
  sender: { full_name: string } | null;
}

/** Adapt the mailbox DTO's split sender name to the student page contract. */
export function mapStudentMessageRow(row: RawStudentMessage): StudentMessage {
  const fullName =
    row.sender?.full_name?.trim() ||
    [row.sender?.first_name, row.sender?.last_name]
      .filter(Boolean)
      .join(' ')
      .trim();

  return {
    ...row,
    sender: fullName ? { full_name: fullName } : null,
  };
}
