import type { LibraryBorrowerInput } from '@/lib/api/library/circulation-desk';

export const EMPTY_BORROWER: LibraryBorrowerInput = { borrower_id: '', borrower_type: 'student' };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isReference(value: string): boolean {
  return UUID.test(value.trim());
}
