/**
 * Transport Module Hooks
 *
 * Provides CRUD operations for transport routes, stops, and student assignments.
 * Part of Phase 3.3 Transport Module.
 */

// Re-export types from API
export type {
  TransportRoute,
  RouteStop,
  StudentTransport,
  CreateRouteInput,
  CreateStopInput,
  Vehicle,
  TransportTrip,
  FuelLog,
} from "@/lib/api/transport";

export {
  useTransportRoutes,
  useTransportRoute,
  useCreateTransportRoute,
  useUpdateTransportRoute,
  useDeleteTransportRoute,
  useCreateRoute,
} from "./routes";

export {
  useCreateRouteStop,
  useUpdateRouteStop,
  useDeleteRouteStop,
  useRouteStudents,
  useStudentTransport,
  useAssignStudentTransport,
  useRemoveStudentTransport,
  useAssignStudentToRoute,
  useRemoveStudentFromRoute,
  useRouteAssignments,
} from "./stops-students";

export {
  useTransportStats,
  useVehicles,
  useVehicle,
  useVehiclesDueService,
  useTransportVehicles,
  useTransportTrips,
  useTodayTrips,
  useScheduleTrip,
  useUpdateTripStatus,
  useFuelLogs,
  useCreateFuelLog,
  useTransportOfficerStats,
  useTransportDrivers,
} from "./vehicles-trips-fuel";
