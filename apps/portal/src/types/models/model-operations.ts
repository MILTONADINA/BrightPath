// ============================================
// Finance Models
// ============================================

export interface Invoice {
  id: string;
  tenantId: string;
  studentId: string;
  invoiceNumber?: string;
  amount: string;
  balanceDue?: string;
  status?: string;
  dueDate?: string;
  description?: string;
  items?: Record<string, unknown>[];
  issuedAt?: string;
  paidAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Payment {
  id: string;
  tenantId: string;
  invoiceId?: string;
  studentId?: string;
  amount: string;
  method?: string;
  reference?: string;
  status?: string;
  transactionId?: string;
  paidAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface FeeProfile {
  id: string;
  tenantId: string;
  name: string;
  description?: string;
  amount?: string;
  frequency?: string;
  items?: Record<string, unknown>[];
  createdAt?: string;
  updatedAt?: string;
}

// ============================================
// Communication Models
// ============================================

export interface Message {
  id: string;
  tenantId: string;
  senderId?: string;
  recipientId?: string;
  subject?: string;
  content: string;
  type?: string;
  status?: string;
  readAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Notification {
  id: string;
  tenantId?: string;
  userId: string;
  title: string;
  body?: string;
  type?: string;
  data?: Record<string, unknown>;
  readAt?: string;
  createdAt?: string;
}

export interface Announcement {
  id: string;
  tenantId: string;
  schoolId?: string;
  title: string;
  content: string;
  type?: string;
  priority?: string;
  targetAudience?: string[];
  publishedAt?: string;
  expiresAt?: string;
  createdBy?: string;
  createdAt?: string;
  updatedAt?: string;
}

// ============================================
// Library Models
// ============================================

export interface LibraryBook {
  id: string;
  tenantId: string;
  title: string;
  author?: string;
  isbn?: string;
  category?: string;
  publisher?: string;
  publicationYear?: number;
  totalCopies?: number;
  availableCopies?: number;
  location?: string;
  coverImage?: string;
  description?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface LibraryTransaction {
  id: string;
  tenantId: string;
  bookId: string;
  borrowerId: string;
  borrowerType?: string;
  borrowedAt: string;
  dueDate: string;
  returnedAt?: string;
  status?: string;
  fineAmount?: string;
  createdAt?: string;
  updatedAt?: string;
}

// ============================================
// Audit & Activity Models
// ============================================

export interface AuditLog {
  id: string;
  tenantId?: string;
  userId?: string;
  action: string;
  entityType?: string;
  entityId?: string;
  oldValues?: Record<string, unknown>;
  newValues?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
  createdAt?: string;
}

export interface Activity {
  id: string;
  tenantId?: string;
  userId?: string;
  type: string;
  description?: string;
  metadata?: Record<string, unknown>;
  createdAt?: string;
}
