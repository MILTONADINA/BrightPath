import { type VisitorOptionalField } from '@/hooks/useSecurityOperations';
import type { BaseField } from './SecurityVisitorEntryForm';

export const VISITOR_FIELD_LABELS: Record<BaseField | VisitorOptionalField, string> = {
  visitor_name: 'Visitor name',
  purpose: 'Purpose of visit',
  host_name: 'Person or office visited (optional)',
  id_document_number: 'Identity document number',
  phone: 'Phone',
  email: 'Email',
};
