export interface Conversation {
  id: string;
  tenant_id: string;
  type: 'direct' | 'group';
  name?: string;
  created_by: string;
  created_at: string;
  updated_at: string;
  last_message_at?: string;
}

export interface ConversationParticipant {
  id: string;
  conversation_id: string;
  user_id: string;
  joined_at: string;
  is_admin: boolean;
  muted_until?: string;
  last_read_at?: string;
}

export interface ConversationMessage {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  message_type: 'text' | 'file' | 'image';
  attachment_url?: string;
  is_edited: boolean;
  created_at: string;
  updated_at: string;
}

export interface ParentTeacherConversation {
  id: string;
  tenant_id: string;
  parent_id: string;
  teacher_id: string;
  student_id?: string;
  subject_id?: string;
  subject_line?: string;
  status: 'open' | 'closed' | 'archived';
  last_message_at: string;
  created_at: string;
  parent?: { id: string; first_name: string; last_name: string };
  teacher?: { id: string; first_name: string; last_name: string };
  counterpart?: { id: string; display_name: string };
  student?: { id: string; first_name: string; last_name: string };
  subject?: { id: string; name: string };
  unread_count?: number;
  last_message?: PTConversationMessage;
}

export interface PTConversationMessage {
  id: string;
  tenant_id: string;
  conversation_id: string;
  sender_id: string;
  message: string;
  attachments: { name: string; url: string; type: string }[];
  is_read: boolean;
  read_at?: string;
  created_at: string;
  sender?: { id: string; first_name: string; last_name: string; role: string };
}
