/**
 * Parent - school info, fees, invoices, attendance, receipts
 */

import { useQuery } from '@tanstack/react-query';
import {
  fetchStudentClassInfo,
  fetchPrincipal,
  fetchChildInvoices,
  fetchChildPayments,
  fetchParentLinkedChildrenActive,
  fetchChildAttendanceForMonth,
  fetchPaymentReceipts,
  type StudentClassInfo,
  type PrincipalInfo,
  type ChildFeeWithType,
  type ChildInvoice,
  type ChildPayment,
  type LinkedChildWithProfile,
  type AttendanceRecordForMonth,
  type PaymentReceiptInfo,
} from '@/lib/api/parent';

export type {
  StudentClassInfo,
  PrincipalInfo,
  ChildFeeWithType,
  ChildInvoice,
  ChildPayment,
  LinkedChildWithProfile,
  AttendanceRecordForMonth,
  PaymentReceiptInfo,
};

export function useStudentClassInfo(studentId: string | undefined, schoolId: string | undefined) {
  return useQuery({
    queryKey: ['student-class-info', studentId],
    queryFn: () => fetchStudentClassInfo(studentId!, schoolId!),
    enabled: !!studentId && !!schoolId,
  });
}

export function usePrincipal(schoolId: string | undefined) {
  return useQuery({
    queryKey: ['principal', schoolId],
    queryFn: () => fetchPrincipal(schoolId!),
    enabled: !!schoolId,
  });
}

export function useChildInvoices(studentId: string | undefined, tenantId: string | undefined) {
  return useQuery({
    queryKey: ['child-invoices', studentId, tenantId],
    queryFn: () => fetchChildInvoices(studentId!, tenantId!),
    enabled: !!studentId && !!tenantId,
  });
}

export function useChildPayments(tenantId: string | undefined, invoiceIds: string[] | undefined) {
  return useQuery({
    queryKey: ['child-payments', tenantId, invoiceIds],
    queryFn: () => fetchChildPayments(tenantId!, invoiceIds!),
    enabled: !!tenantId && !!invoiceIds && invoiceIds.length > 0,
  });
}

export function useParentLinkedChildrenActive(parentId: string | undefined) {
  return useQuery({
    queryKey: ['parent-children', parentId],
    queryFn: () => fetchParentLinkedChildrenActive(parentId!),
    enabled: !!parentId,
  });
}

export function useChildAttendanceForMonth(
  studentId: string | undefined,
  tenantId: string | undefined,
  monthStart: string | undefined,
  monthEnd: string | undefined
) {
  return useQuery({
    queryKey: ['child-attendance', studentId, monthStart, monthEnd, tenantId],
    queryFn: () => fetchChildAttendanceForMonth(studentId!, tenantId!, monthStart!, monthEnd!),
    enabled: !!studentId && !!tenantId && !!monthStart && !!monthEnd,
  });
}

export function usePaymentReceipts(invoiceId: string | undefined) {
  return useQuery({
    queryKey: ['payment-receipts', invoiceId],
    queryFn: () => fetchPaymentReceipts(invoiceId!),
    enabled: !!invoiceId,
  });
}
