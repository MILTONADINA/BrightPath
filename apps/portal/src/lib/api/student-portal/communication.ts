/**
 * Student Portal Service - Communication, Parent & Profile
 *
 * Announcements, messages, parent views, profile, and preferences.
 */

import { backendApi } from '../backendApi';
import { studentPortalService as core } from './core';
import {
  mapAnnouncementRow,
  type RawAnnouncementRow,
  type StudentAnnouncement,
} from './announcement-mapper';

// Raw `invoices` row from the backend: money columns are `total_amount`,
// `amount_paid`, DB-derived `balance` (Decimal -> JSON strings). NO `paid_amount`.
interface RawChildInvoiceRow {
  id: string;
  invoice_number: string;
  total_amount?: number | string | null;
  amount_paid?: number | string | null;
  balance?: number | string | null;
  status: string;
  due_date: string | null;
  created_at: string;
  description: string | null;
  academic_years?: { name: string } | null;
  terms?: { name: string } | null;
}
// Portal shape: backend `amount_paid` is exposed as `paid_amount`.
type ChildInvoice = Omit<RawChildInvoiceRow, 'total_amount' | 'amount_paid' | 'balance'> &
  { total_amount: number; paid_amount: number; balance: number };

// Extend the core service object with communication methods
Object.assign(core, {
  /**
   * Get announcements for a tenant.
   *
   * The backend returns RAW Prisma `announcements` rows (`title`/`content`,
   * author joined as `users.{first_name,last_name}`), NOT `subject`/`body`/
   * `profiles`. mapAnnouncementRow translates the wire columns to the shape the
   * StudentAnnouncements page renders — otherwise every card and the detail
   * dialog show a blank heading + body (silent dead data).
   */
  async getAnnouncements(_tenantId: string): Promise<StudentAnnouncement[]> {
    // The backend paginates announcements as { data, meta } — unwrap the array.
    const { data } = await backendApi.get<{ data: RawAnnouncementRow[] }>(
      '/communication/announcements',
      { params: { type: 'announcement', limit: 50 } },
    );
    return (data?.data ?? []).map(mapAnnouncementRow);
  },

  /**
   * Get messages for a student
   */
  async getStudentMessages(_profileId: string, _tenantId: string): Promise<{
    id: string;
    subject: string;
    body: string;
    created_at: string;
    read_at?: string;
    sender?: { full_name: string } | null;
  }[]> {
    // The backend derives the recipient from the JWT; GET /communication/messages
    // is the inbox route (the /inbox suffix never existed). Tolerate both a bare
    // array and a { data, meta } envelope.
    const { data } = await backendApi.get<
      | {
          id: string;
          subject: string;
          body: string;
          created_at: string;
          read_at?: string;
          sender?: { full_name: string } | null;
        }[]
      | { data: { id: string; subject: string; body: string; created_at: string; read_at?: string; sender?: { full_name: string } | null }[] }
    >('/communication/messages', {
      params: { limit: 50 }
    });
    return Array.isArray(data) ? data : (data?.data ?? []);
  },

  /**
   * Get children linked to a parent
   */
  async getParentChildren(parentUserId: string): Promise<{
    id: string;
    full_name: string;
    admission_number?: string;
  }[]> {
    const { data } = await backendApi.get<{
      id: string;
      full_name: string;
      admission_number?: string;
    }[]>(`/parents/${parentUserId}/children`);
    return data;
  },

  /**
   * Get invoices for a child (parent view).
   *
   * Backend returns RAW Prisma `invoices` rows: money columns are `total_amount`,
   * `amount_paid` and the DB-derived `balance` (Decimal -> JSON strings). There is
   * NO `paid_amount` column. Map `amount_paid -> paid_amount` here (mirroring
   * bursar.ts mapInvoiceRow) so ChildFees reads real Paid/Balance, not `0`.
   */
  async getChildInvoices(studentId: string, _tenantId: string): Promise<ChildInvoice[]> {
    const { data } = await backendApi.get<RawChildInvoiceRow[]>(
      `/finance/students/${studentId}/invoices`,
    );
    return (data ?? []).map(({ amount_paid, ...row }) => {
      const total = Number(row.total_amount ?? 0);
      const paid = Number(amount_paid ?? 0);
      return {
        ...row,
        total_amount: total,
        paid_amount: paid,
        balance: row.balance != null ? Number(row.balance) : total - paid,
      };
    });
  },

  /**
   * Get payments for child invoices
   */
  async getChildPayments(_tenantId: string, invoiceIds: string[]): Promise<{
    id: string;
    amount: number;
    payment_method: string | null;
    payment_reference: string | null;
    status: string;
    paid_at: string | null;
    created_at: string;
    invoices?: { invoice_number: string; description: string | null } | null;
  }[]> {
    if (invoiceIds.length === 0) return [];
    const { data } = await backendApi.get<{
      id: string;
      amount: number;
      payment_method: string | null;
      payment_reference: string | null;
      status: string;
      paid_at: string | null;
      created_at: string;
      invoices?: { invoice_number: string; description: string | null } | null;
    }[]>('/finance/payments/by-invoices', {
      params: { invoiceIds: invoiceIds.join(',') }
    });
    return data;
  },

  /**
   * Get parent profile (self-read; backend resolves the caller from the JWT, so
   * `_userId` is no longer sent in the path).
   */
  async getParentProfile(_userId: string): Promise<{
    id: string;
    full_name: string | null;
    email: string | null;
    phone: string | null;
    [key: string]: unknown;
  } | null> {
    const { data } = await backendApi.get<{
      id: string;
      full_name: string | null;
      email: string | null;
      phone: string | null;
      [key: string]: unknown;
    } | null>(`/users/me/profile`);
    return data;
  },

  /**
   * Get notification preferences (self-read via GET /users/me/notification-preferences).
   */
  async getNotificationPreferences(_userId: string): Promise<{
    email_enabled?: boolean;
    sms_enabled?: boolean;
    whatsapp_enabled?: boolean;
    marketing_enabled?: boolean;
    photo_consent?: boolean;
    data_sharing_consent?: boolean;
  } | null> {
    const { data } = await backendApi.get<{
      email_enabled?: boolean;
      sms_enabled?: boolean;
      whatsapp_enabled?: boolean;
      marketing_enabled?: boolean;
      photo_consent?: boolean;
      data_sharing_consent?: boolean;
    } | null>(`/users/me/notification-preferences`);
    return data;
  },

  /**
   * Update parent profile
   */
  async updateParentProfile(_userId: string, profileData: {
    full_name?: string;
    phone?: string;
  }): Promise<void> {
    await backendApi.patch(`/users/me/profile`, profileData);
  },

  /**
   * Upsert notification preferences
   */
  async upsertNotificationPreferences(_userId: string, _tenantId: string, prefs: {
    email_enabled?: boolean;
    sms_enabled?: boolean;
    whatsapp_enabled?: boolean;
    marketing_enabled?: boolean;
    photo_consent?: boolean;
    data_sharing_consent?: boolean;
  }): Promise<void> {
    await backendApi.post('/users/notification-preferences', prefs);
  },

  /**
   * Get payment receipts for an invoice
   */
  async getPaymentReceipts(invoiceId: string): Promise<{
    id: string;
    receipts?: {
      receipt_number: string;
      issued_at: string;
    } | null;
  }[]> {
    const { data } = await backendApi.get<{
      id: string;
      receipts?: {
        receipt_number: string;
        issued_at: string;
      } | null;
    }[]>(`/finance/invoices/${invoiceId}/receipts`);
    return data;
  },

  /**
   * Get student class info (teacher assignments)
   */
  async getStudentClassInfo(studentId: string, _schoolId: string): Promise<{
    classTeacher: {
      id: string;
      name: string;
      email: string;
    } | null;
    subjectTeachers: {
      id: string;
      name: string;
      email: string;
      subject: string;
    }[];
    className: string;
  } | null> {
    const { data } = await backendApi.get<{
      classTeacher: {
        id: string;
        name: string;
        email: string;
      } | null;
      subjectTeachers: {
        id: string;
        name: string;
        email: string;
        subject: string;
      }[];
      className: string;
    } | null>(`/parents/student/${studentId}/class-info`);
    return data;
  },

  /**
   * Get school principal
   */
  async getSchoolPrincipal(schoolId: string): Promise<{
    id: string;
    name: string;
    email: string;
  } | null> {
    const { data } = await backendApi.get<{
      id: string;
      name: string;
      email: string;
    } | null>(`/parents/school/${schoolId}/principal`);
    return data;
  }
});

// Re-export the extended service
export { core as studentPortalServiceExtended };
