/**
 * React Query Hooks for Library and Transport - with authorization
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { addBook, searchBooks, borrowBook as borrowBookFn, returnBook as returnBookFn, getBorrowingHistory, getOverdueBooks } from '@/lib/api/library';
import { fetchTransportRoutes, addRouteStops, assignStudentToRoute, fetchRouteAssignments, fetchClassTimetable } from '@/lib/api/transport_timetable';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';

type LibraryQueryParams = Record<string, string | boolean | undefined>;
type BookCondition = 'good' | 'damaged' | 'lost' | string;
type RouteStop = { name: string; pickup_time?: string; latitude?: number; longitude?: number };

export const libraryKeys = { all: ['library'] as const, books: (params: LibraryQueryParams) => [...libraryKeys.all, 'books', params] as const, borrowing: (params: LibraryQueryParams) => [...libraryKeys.all, 'borrowing', params] as const, overdue: () => [...libraryKeys.all, 'overdue'] as const };
export const transportKeys = { all: ['transport'] as const, routes: (orgId?: string) => [...transportKeys.all, 'routes', orgId] as const, assignments: (routeId: string) => [...transportKeys.all, 'assignments', routeId] as const, timetable: (classId: string) => [...transportKeys.all, 'timetable', classId] as const };

// Queries
export function useSearchBooks(params: { search?: string; category?: string; available?: boolean }) { return useQuery({ queryKey: libraryKeys.books(params), queryFn: () => searchBooks(params) }); }
export function useBorrowingHistory(params: { borrowerType?: 'student' | 'staff'; borrowerId?: string; status?: string }) {
  return useQuery({
    queryKey: libraryKeys.borrowing(params),
    queryFn: () => {
      const { status } = params;
      if (
        status !== undefined && status !== 'borrowed' && status !== 'returned' &&
        status !== 'overdue' && status !== 'lost'
      ) {
        throw new Error(`Unsupported borrowing status: ${status}`);
      }
      return getBorrowingHistory({ ...params, status });
    },
  });
}
export function useOverdueBooks() { return useQuery({ queryKey: libraryKeys.overdue(), queryFn: getOverdueBooks }); }
export function useTransportRoutes(organizationId?: string) { return useQuery({ queryKey: transportKeys.routes(organizationId), queryFn: () => fetchTransportRoutes(organizationId) }); }
export function useRouteAssignments(routeId: string) { return useQuery({ queryKey: transportKeys.assignments(routeId), queryFn: () => fetchRouteAssignments(routeId), enabled: !!routeId }); }
export function useClassTimetable(classId: string) { return useQuery({ queryKey: transportKeys.timetable(classId), queryFn: () => fetchClassTimetable(classId), enabled: !!classId }); }

// Library Mutations
export function useAddBook() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (book: Parameters<typeof addBook>[0]) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "library_books");
      const result = await addBook(book);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "library_book.added", entityType: "library_book", entityId: result?.id, details: { title: book.title } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: libraryKeys.all }); },
  });
}

export function useBorrowBook() {
  const queryClient = useQueryClient();
  const { user, profile } = useAuth();
  return useMutation({
    mutationFn: async ({ bookId, borrowerType, borrowerId, dueDate }: { bookId: string; borrowerType: 'student' | 'staff'; borrowerId: string; dueDate: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "library_borrowings");
      const result = await borrowBookFn({
        book_id: bookId,
        borrower_type: borrowerType,
        borrower_id: borrowerId,
        due_date: dueDate,
        issued_by: user?.id,
      });
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "library_book.borrowed", entityType: "library_borrowing", entityId: result?.id, details: { bookId, borrowerId } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: libraryKeys.all }); },
  });
}

export function useReturnBook() {
  const queryClient = useQueryClient();
  const { user, profile } = useAuth();
  return useMutation({
    mutationFn: async ({ borrowingId, condition }: { borrowingId: string; condition: BookCondition }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "library_borrowings", borrowingId);
      const result = await returnBookFn(borrowingId, condition, user?.id || '');
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "library_book.returned", entityType: "library_borrowing", entityId: borrowingId, details: { condition } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: libraryKeys.all }); },
  });
}

// Transport Mutations
export function useAddRouteStops() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async ({ routeId, stops }: { routeId: string; stops: RouteStop[] }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "transport_routes", routeId);
      const result = await addRouteStops(
        routeId,
        stops.map((stop, index) => ({
          stop_name: stop.name,
          stop_order: index + 1,
          pickup_time: stop.pickup_time,
        })),
      );
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "route_stops.added", entityType: "transport_route", entityId: routeId, details: { stopsCount: stops.length } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: transportKeys.all }); },
  });
}

export function useAssignToRoute() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (assignment: Parameters<typeof assignStudentToRoute>[0]) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "route_assignments");
      const result = await assignStudentToRoute(assignment);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "student.assigned_to_route", entityType: "route_assignment", entityId: result?.id, details: { studentId: assignment.student_id, routeId: assignment.route_id } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: transportKeys.all }); },
  });
}
