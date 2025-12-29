import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { backendApi } from "@/lib/backend-api";
import { useToast } from "@/hooks/use-toast";

// Types
interface Dormitory {
  id: string;
  name: string;
  dormitory_type: string;
  capacity: number;
  status: string;
  warden_id?: string;
  location?: string;
  tenant_id: string;
}

interface DormitoryRoom {
  id: string;
  dormitory_id: string;
  room_number: string;
  floor?: number;
  capacity: number;
  room_type?: string;
  dormitories?: Dormitory;
}

interface BedAllocation {
  id: string;
  student_id: string;
  room_id: string;
  bed_number: string;
  start_date: string;
  end_date?: string;
  status: string;
  students?: { first_name: string; last_name: string };
  dormitory_rooms?: DormitoryRoom;
}

interface ExeatRequest {
  id: string;
  student_id: string;
  departure_date: string;
  expected_return_date: string;
  actual_return_date?: string;
  reason: string;
  destination?: string;
  guardian_contact?: string;
  status: string;
  approved_by?: string;
  approved_at?: string;
  rejection_reason?: string;
  students?: { first_name: string; last_name: string };
}

interface BoardingStats {
  totalDormitories: number;
  totalRooms: number;
  totalCapacity: number;
  occupiedBeds: number;
  availableBeds: number;
  occupancyRate: number;
  pendingExeats: number;
  studentsOnExeat: number;
}

// ========== DORMITORIES ==========
export function useDormitories(filters?: {
  type?: string;
  status?: string;
}) {
  return useQuery({
    queryKey: ["dormitories", filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.type) params.append("type", filters.type);
      if (filters?.status) params.append("status", filters.status);
      
      const { data } = await backendApi.get(`/boarding/dormitories?${params}`);
      return data.data as Dormitory[];
    },
  });
}

export function useDormitory(id: string) {
  return useQuery({
    queryKey: ["dormitory", id],
    queryFn: async () => {
      const { data } = await backendApi.get(`/boarding/dormitories/${id}`);
      return data.data;
    },
    enabled: !!id,
  });
}

export function useCreateDormitory() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (dormitory: Partial<Dormitory>) => {
      const { data } = await backendApi.post("/boarding/dormitories", dormitory);
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["dormitories"] });
      toast({ title: "Dormitory created successfully" });
    },
    onError: () => {
      toast({ title: "Failed to create dormitory", variant: "destructive" });
    },
  });
}

// ========== ROOMS ==========
export function useDormitoryRooms(dormitoryId?: string) {
  return useQuery({
    queryKey: ["dormitory-rooms", dormitoryId],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (dormitoryId) params.append("dormitoryId", dormitoryId);
      
      const { data } = await backendApi.get(`/boarding/rooms?${params}`);
      return data.data as DormitoryRoom[];
    },
  });
}

export function useCreateRoom() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (room: Partial<DormitoryRoom>) => {
      const { data } = await backendApi.post("/boarding/rooms", room);
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["dormitory-rooms"] });
      toast({ title: "Room created successfully" });
    },
    onError: () => {
      toast({ title: "Failed to create room", variant: "destructive" });
    },
  });
}

// ========== BED ALLOCATIONS ==========
export function useBedAllocations(filters?: {
  roomId?: string;
  studentId?: string;
  status?: string;
}) {
  return useQuery({
    queryKey: ["bed-allocations", filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.roomId) params.append("roomId", filters.roomId);
      if (filters?.studentId) params.append("studentId", filters.studentId);
      if (filters?.status) params.append("status", filters.status);
      
      const { data } = await backendApi.get(`/boarding/allocations?${params}`);
      return data.data as BedAllocation[];
    },
  });
}

export function useAllocateBed() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (data: {
      studentId: string;
      roomId: string;
      bedNumber: string;
      startDate: string;
    }) => {
      const response = await backendApi.post("/boarding/allocations", data);
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["bed-allocations"] });
      queryClient.invalidateQueries({ queryKey: ["boarding-stats"] });
      toast({ title: "Bed allocated successfully" });
    },
    onError: () => {
      toast({ title: "Failed to allocate bed", variant: "destructive" });
    },
  });
}

export function useEndBedAllocation() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ id, endDate }: { id: string; endDate: string }) => {
      const { data } = await backendApi.post(`/boarding/allocations/${id}/end`, { endDate });
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["bed-allocations"] });
      queryClient.invalidateQueries({ queryKey: ["boarding-stats"] });
      toast({ title: "Bed allocation ended" });
    },
    onError: () => {
      toast({ title: "Failed to end allocation", variant: "destructive" });
    },
  });
}

// ========== EXEAT REQUESTS ==========
export function useExeatRequests(filters?: {
  studentId?: string;
  status?: string;
  fromDate?: string;
  toDate?: string;
}) {
  return useQuery({
    queryKey: ["exeat-requests", filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.studentId) params.append("studentId", filters.studentId);
      if (filters?.status) params.append("status", filters.status);
      if (filters?.fromDate) params.append("fromDate", filters.fromDate);
      if (filters?.toDate) params.append("toDate", filters.toDate);
      
      const { data } = await backendApi.get(`/boarding/exeats?${params}`);
      return data.data as ExeatRequest[];
    },
  });
}

export function useCreateExeatRequest() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (request: Partial<ExeatRequest>) => {
      const { data } = await backendApi.post("/boarding/exeats", request);
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["exeat-requests"] });
      toast({ title: "Exeat request submitted" });
    },
    onError: () => {
      toast({ title: "Failed to submit exeat request", variant: "destructive" });
    },
  });
}

export function useApproveExeat() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await backendApi.post(`/boarding/exeats/${id}/approve`);
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["exeat-requests"] });
      toast({ title: "Exeat approved" });
    },
    onError: () => {
      toast({ title: "Failed to approve exeat", variant: "destructive" });
    },
  });
}

export function useRejectExeat() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason: string }) => {
      const { data } = await backendApi.post(`/boarding/exeats/${id}/reject`, { reason });
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["exeat-requests"] });
      toast({ title: "Exeat rejected" });
    },
    onError: () => {
      toast({ title: "Failed to reject exeat", variant: "destructive" });
    },
  });
}

export function useRecordExeatReturn() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await backendApi.post(`/boarding/exeats/${id}/return`);
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["exeat-requests"] });
      toast({ title: "Return recorded successfully" });
    },
    onError: () => {
      toast({ title: "Failed to record return", variant: "destructive" });
    },
  });
}

// ========== STATS ==========
export function useBoardingStats() {
  return useQuery({
    queryKey: ["boarding-stats"],
    queryFn: async () => {
      const { data } = await backendApi.get("/boarding/stats");
      return data.data as BoardingStats;
    },
  });
}

