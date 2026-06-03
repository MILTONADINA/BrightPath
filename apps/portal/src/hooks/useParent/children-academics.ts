/**
 * Parent - children, grades, attendance, fees, messages
 */

import { useQuery } from '@tanstack/react-query';
import {
  fetchParentChildren,
  fetchChildGrades,
  fetchChildAttendance,
  fetchChildFees,
  fetchParentMessages,
  fetchParentTerms,
  fetchParentGradesForTerm,
  fetchChildFeesDetails,
  fetchCurrentTerm,
  type ParentChild,
  type ChildGrade,
  type ChildAttendance,
  type ChildFee,
  type TermItem,
  type GradeWithDetails,
  type CurrentTerm,
} from '@/lib/api/parent';

export type { ParentChild, ChildGrade, ChildAttendance, ChildFee, TermItem, GradeWithDetails, CurrentTerm };

export function useParentChildren(parentId: string | undefined) {
  return useQuery({
    queryKey: ['parent-children', parentId],
    queryFn: () => fetchParentChildren(parentId!),
    enabled: !!parentId,
    staleTime: 1000 * 60 * 5,
  });
}

export function useChildGrades(studentId: string | undefined) {
  return useQuery({
    queryKey: ['child-grades', studentId],
    queryFn: () => fetchChildGrades(studentId!),
    enabled: !!studentId,
  });
}

export function useChildAttendance(studentId: string | undefined) {
  return useQuery({
    queryKey: ['child-attendance', studentId],
    queryFn: () => fetchChildAttendance(studentId!),
    enabled: !!studentId,
  });
}

export function useChildFees(studentId: string | undefined) {
  return useQuery({
    queryKey: ['child-fees', studentId],
    queryFn: () => fetchChildFees(studentId!),
    enabled: !!studentId,
  });
}

export function useParentMessages(parentId: string | undefined) {
  return useQuery({
    queryKey: ['parent-messages', parentId],
    queryFn: () => fetchParentMessages(parentId!),
    enabled: !!parentId,
  });
}

export function useParentTerms(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['terms', tenantId],
    queryFn: () => fetchParentTerms(tenantId!),
    enabled: !!tenantId,
  });
}

export function useParentGradesForTerm(studentId: string | undefined, termId: string | undefined) {
  return useQuery({
    queryKey: ['parent-grades', studentId, termId],
    queryFn: () => fetchParentGradesForTerm(studentId!, termId!),
    enabled: !!studentId && !!termId,
  });
}

export function useChildFeesDetails(studentId: string | undefined, tenantId: string | undefined) {
  return useQuery({
    queryKey: ['child-fees-details', studentId, tenantId],
    queryFn: () => fetchChildFeesDetails(studentId!, tenantId!),
    enabled: !!studentId && !!tenantId,
  });
}

export function useCurrentTerm(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['current-term', tenantId],
    queryFn: () => fetchCurrentTerm(tenantId!),
    enabled: !!tenantId,
  });
}
