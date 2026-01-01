/**
 * React Query Hooks for Library and Transport
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import {
    addBook,
    searchBooks,
    borrowBook as borrowBookFn,
    returnBook as returnBookFn,
    getBorrowingHistory,
    getOverdueBooks,
} from '@/lib/api/library';
import {
    fetchTransportRoutes,
    addRouteStops,
    assignStudentToRoute,
    fetchRouteAssignments,
    fetchClassTimetable,
} from '@/lib/api/transport_timetable';

type LibraryQueryParams = Record<string, string | boolean | undefined>;
type BookCondition = 'good' | 'damaged' | 'lost' | string;
type BorrowingStatus = 'borrowed' | 'returned' | 'overdue' | string;
type RouteStop = { name: string; pickup_time?: string; latitude?: number; longitude?: number };

// Query Keys
export const libraryKeys = {
    all: ['library'] as const,
    books: (params: LibraryQueryParams) => [...libraryKeys.all, 'books', params] as const,
    borrowing: (params: LibraryQueryParams) => [...libraryKeys.all, 'borrowing', params] as const,
    overdue: () => [...libraryKeys.all, 'overdue'] as const,
};

export const transportKeys = {
    all: ['transport'] as const,
    routes: (orgId?: string) => [...transportKeys.all, 'routes', orgId] as const,
    assignments: (routeId: string) => [...transportKeys.all, 'assignments', routeId] as const,
    timetable: (classId: string) => [...transportKeys.all, 'timetable', classId] as const,
};

// Library Hooks

export function useSearchBooks(params: {
    query?: string;
    category?: string;
    organizationId?: string;
    availableOnly?: boolean;
}) {
    return useQuery({
        queryKey: libraryKeys.books(params),
        queryFn: () => searchBooks(params),
    });
}

export function useAddBook() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: addBook,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: libraryKeys.all });
        },
    });
}

export function useBorrowBook() {
    const queryClient = useQueryClient();
    const { user } = useAuth();

    return useMutation({
        mutationFn: ({ bookId, borrowerType, borrowerId, dueDate }: {
            bookId: string;
            borrowerType: 'student' | 'staff';
            borrowerId: string;
            dueDate: string;
        }) =>
            borrowBookFn(bookId, borrowerType, borrowerId, dueDate, user?.id || ''),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: libraryKeys.all });
        },
    });
}

export function useReturnBook() {
    const queryClient = useQueryClient();
    const { user } = useAuth();

    return useMutation({
        mutationFn: ({ borrowingId, condition }: { borrowingId: string; condition: BookCondition }) =>
            returnBookFn(borrowingId, condition, user?.id || ''),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: libraryKeys.all });
        },
    });
}

export function useBorrowingHistory(params: {
    borrowerType?: 'student' | 'staff';
    borrowerId?: string;
    status?: BorrowingStatus;
}) {
    return useQuery({
        queryKey: libraryKeys.borrowing(params),
        queryFn: () => getBorrowingHistory(params),
    });
}

export function useOverdueBooks() {
    return useQuery({
        queryKey: libraryKeys.overdue(),
        queryFn: getOverdueBooks,
    });
}

// Transport Hooks

export function useTransportRoutes(organizationId?: string) {
    return useQuery({
        queryKey: transportKeys.routes(organizationId),
        queryFn: () => fetchTransportRoutes(organizationId),
    });
}

export function useAddRouteStops() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({ routeId, stops }: { routeId: string; stops: RouteStop[] }) => addRouteStops(routeId, stops),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: transportKeys.all });
        },
    });
}

export function useAssignToRoute() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: assignStudentToRoute,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: transportKeys.all });
        },
    });
}

export function useRouteAssignments(routeId: string) {
    return useQuery({
        queryKey: transportKeys.assignments(routeId),
        queryFn: () => fetchRouteAssignments(routeId),
        enabled: !!routeId,
    });
}

export function useClassTimetable(classId: string) {
    return useQuery({
        queryKey: transportKeys.timetable(classId),
        queryFn: () => fetchClassTimetable(classId),
        enabled: !!classId,
    });
}
