export class CreateMessageDto {
  subject: string;
  body: string;
  recipients: string[]; // Array of UUIDs for individual recipients
  recipient_type: 'individual' | 'role' | 'class' | 'all';
  priority?: 'low' | 'normal' | 'high' | 'urgent';
  // Optional: if sending to 'class' or 'role', we might use recipients array or separate fields,
  // but let's assume 'recipients' contains the refined IDs or we just handle 'individual' for now as per ParentMessages needs.
  // ParentMessages selects specific IDs.
}
