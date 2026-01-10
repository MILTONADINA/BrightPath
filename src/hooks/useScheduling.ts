/**
 * Scheduling & Transport Hooks
 * 
 * React Query hooks for scheduling and transport pages
 */

import { useQuery } from '@tanstack/react-query';
import {
  fetchScheduleClasses,
  fetchScheduleSubjects,
  fetchScheduleTeachers,
  fetchScheduleRooms,
  fetchTimetableSlots,
  fetchTransportRoutes,
  fetchTransportVehicles,
  fetchTransportAssignments,
  type TimetableSlot,
  type ScheduleClass,
  type ScheduleSubject,
  type ScheduleTeacher,
  type ScheduleRoom,
  type TransportRoute,
  type TransportVehicle,
  type TransportAssignment,
} from '@/lib/api/scheduling';

// Re-export types
export type { TimetableSlot, ScheduleClass, ScheduleSubject, ScheduleTeacher, ScheduleRoom, TransportRoute, TransportVehicle, TransportAssignment };

// Scheduling
export function useScheduleClasses(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['schedule-classes', tenantId],
    queryFn: () => fetchScheduleClasses(tenantId!),
    enabled: !!tenantId,
  });
}

export function useScheduleSubjects(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['schedule-subjects', tenantId],
    queryFn: () => fetchScheduleSubjects(tenantId!),
    enabled: !!tenantId,
  });
}

export function useScheduleTeachers(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['schedule-teachers', tenantId],
    queryFn: () => fetchScheduleTeachers(tenantId!),
    enabled: !!tenantId,
  });
}

export function useScheduleRooms(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['schedule-rooms', tenantId],
    queryFn: () => fetchScheduleRooms(tenantId!),
    enabled: !!tenantId,
  });
}

export function useTimetableSlots(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['timetable-slots', tenantId],
    queryFn: () => fetchTimetableSlots(tenantId!),
    enabled: !!tenantId,
  });
}

// Transport
export function useTransportRoutes(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['transport-routes', tenantId],
    queryFn: () => fetchTransportRoutes(tenantId!),
    enabled: !!tenantId,
  });
}

export function useTransportVehicles(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['transport-vehicles', tenantId],
    queryFn: () => fetchTransportVehicles(tenantId!),
    enabled: !!tenantId,
  });
}

export function useTransportAssignments(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['transport-assignments', tenantId],
    queryFn: () => fetchTransportAssignments(tenantId!),
    enabled: !!tenantId,
  });
}
