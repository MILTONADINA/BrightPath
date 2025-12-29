import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { backendApi } from "@/lib/backend-api";
import { useToast } from "@/hooks/use-toast";

// Types
interface TransportVehicle {
  id: string;
  registration_number: string;
  make?: string;
  model?: string;
  capacity: number;
  status: string;
  insurance_expiry?: string;
  last_service_date?: string;
  tenant_id: string;
}

interface TransportDriver {
  id: string;
  full_name: string;
  phone?: string;
  license_number?: string;
  license_expiry?: string;
  status: string;
  tenant_id: string;
}

interface TransportRoute {
  id: string;
  name: string;
  description?: string;
  vehicle_id?: string;
  is_active: boolean;
  distance_km?: number;
  estimated_duration?: number;
  transport_vehicles?: TransportVehicle;
  route_stops?: RouteStop[];
  tenant_id: string;
}

interface RouteStop {
  id: string;
  route_id: string;
  name: string;
  latitude?: number;
  longitude?: number;
  stop_order: number;
  pickup_time?: string;
  dropoff_time?: string;
}

interface TransportStats {
  totalVehicles: number;
  activeVehicles: number;
  totalDrivers: number;
  activeDrivers: number;
  totalRoutes: number;
  activeRoutes: number;
  studentsUsingTransport: number;
}

// ========== VEHICLES ==========
export function useTransportVehicles(filters?: {
  status?: string;
  search?: string;
}) {
  return useQuery({
    queryKey: ["transport-vehicles", filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.status) params.append("status", filters.status);
      if (filters?.search) params.append("search", filters.search);
      
      const { data } = await backendApi.get(`/transport/vehicles?${params}`);
      return data.data as TransportVehicle[];
    },
  });
}

export function useCreateVehicle() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (vehicle: Partial<TransportVehicle>) => {
      const { data } = await backendApi.post("/transport/vehicles", vehicle);
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["transport-vehicles"] });
      toast({ title: "Vehicle added successfully" });
    },
    onError: () => {
      toast({ title: "Failed to add vehicle", variant: "destructive" });
    },
  });
}

export function useUpdateVehicle() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ id, ...data }: Partial<TransportVehicle> & { id: string }) => {
      const response = await backendApi.patch(`/transport/vehicles/${id}`, data);
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["transport-vehicles"] });
      toast({ title: "Vehicle updated successfully" });
    },
    onError: () => {
      toast({ title: "Failed to update vehicle", variant: "destructive" });
    },
  });
}

// ========== DRIVERS ==========
export function useTransportDrivers(filters?: {
  status?: string;
  search?: string;
}) {
  return useQuery({
    queryKey: ["transport-drivers", filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.status) params.append("status", filters.status);
      if (filters?.search) params.append("search", filters.search);
      
      const { data } = await backendApi.get(`/transport/drivers?${params}`);
      return data.data as TransportDriver[];
    },
  });
}

export function useCreateDriver() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (driver: Partial<TransportDriver>) => {
      const { data } = await backendApi.post("/transport/drivers", driver);
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["transport-drivers"] });
      toast({ title: "Driver added successfully" });
    },
    onError: () => {
      toast({ title: "Failed to add driver", variant: "destructive" });
    },
  });
}

export function useAssignDriverToVehicle() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ driverId, vehicleId }: { driverId: string; vehicleId: string }) => {
      const { data } = await backendApi.post(`/transport/drivers/${driverId}/assign-vehicle`, { vehicleId });
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["transport-drivers"] });
      queryClient.invalidateQueries({ queryKey: ["transport-vehicles"] });
      toast({ title: "Driver assigned to vehicle" });
    },
    onError: () => {
      toast({ title: "Failed to assign driver", variant: "destructive" });
    },
  });
}

// ========== ROUTES ==========
export function useTransportRoutes(filters?: {
  vehicleId?: string;
  active?: boolean;
}) {
  return useQuery({
    queryKey: ["transport-routes", filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.vehicleId) params.append("vehicleId", filters.vehicleId);
      if (filters?.active !== undefined) params.append("active", String(filters.active));
      
      const { data } = await backendApi.get(`/transport/routes?${params}`);
      return data.data as TransportRoute[];
    },
  });
}

export function useTransportRoute(id: string) {
  return useQuery({
    queryKey: ["transport-route", id],
    queryFn: async () => {
      const { data } = await backendApi.get(`/transport/routes/${id}`);
      return data.data as TransportRoute;
    },
    enabled: !!id,
  });
}

export function useCreateRoute() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (route: Partial<TransportRoute>) => {
      const { data } = await backendApi.post("/transport/routes", route);
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["transport-routes"] });
      toast({ title: "Route created successfully" });
    },
    onError: () => {
      toast({ title: "Failed to create route", variant: "destructive" });
    },
  });
}

export function useUpdateRoute() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ id, ...data }: Partial<TransportRoute> & { id: string }) => {
      const response = await backendApi.patch(`/transport/routes/${id}`, data);
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["transport-routes"] });
      toast({ title: "Route updated successfully" });
    },
    onError: () => {
      toast({ title: "Failed to update route", variant: "destructive" });
    },
  });
}

// ========== STUDENT ASSIGNMENTS ==========
export function useAssignStudentToRoute() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (data: {
      studentId: string;
      routeId: string;
      stopId?: string;
      pickupTime?: string;
      dropoffTime?: string;
    }) => {
      const response = await backendApi.post("/transport/assignments", data);
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["transport-assignments"] });
      toast({ title: "Student assigned to route" });
    },
    onError: () => {
      toast({ title: "Failed to assign student", variant: "destructive" });
    },
  });
}

export function useStudentTransportAssignments(filters?: {
  routeId?: string;
  studentId?: string;
  active?: boolean;
}) {
  return useQuery({
    queryKey: ["transport-assignments", filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.routeId) params.append("routeId", filters.routeId);
      if (filters?.studentId) params.append("studentId", filters.studentId);
      if (filters?.active !== undefined) params.append("active", String(filters.active));
      
      const { data } = await backendApi.get(`/transport/assignments?${params}`);
      return data.data;
    },
  });
}

// ========== STATS ==========
export function useTransportStats() {
  return useQuery({
    queryKey: ["transport-stats"],
    queryFn: async () => {
      const { data } = await backendApi.get("/transport/stats");
      return data.data as TransportStats;
    },
  });
}

