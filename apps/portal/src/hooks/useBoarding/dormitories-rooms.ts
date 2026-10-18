/**
 * Boarding - dormitories and rooms
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { backendApi } from "@/lib/backend-api";
import { useToast } from "@/hooks/useToast";
import { useAuth } from "@/contexts/AuthContext";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";
import type { Dormitory, DormitoryRoom } from './types';
import { mapDormitory, mapDormitoryRoom } from './mappers';
import { fetchAllRows } from '@/lib/api/pagination';

/**
 * The dialog form names the gender field `gender`, but CreateDormitoryDto /
 * UpdateDormitoryDto whitelist `gender_restriction` only — rename it (and drop
 * the unknown `gender` key) so forbidNonWhitelisted does not 400 the request.
 * organization_id is server-derived from the caller's tenant by the controller,
 * so the portal never sends it (tenant isolation).
 */
function toDormitoryDtoPayload(
  dormitory: Partial<Dormitory> & { gender?: string }
): Record<string, unknown> {
  const { gender, ...rest } = dormitory;
  return {
    ...rest,
    ...(gender !== undefined ? { gender_restriction: gender } : {}),
  };
}

export function useDormitories(filters?: { type?: string; status?: string }) {
  return useQuery({
    queryKey: ["dormitories", filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.type) params.append("type", filters.type);
      if (filters?.status) params.append("status", filters.status);
      const rows = await fetchAllRows<Record<string, unknown>>((after) => {
        const pageParams = new URLSearchParams(params);
        if (after) pageParams.set('after', after);
        return backendApi.get(`/boarding/dormitories?${pageParams}`);
      });
      // backendApi already unwraps the {success,data} envelope, so `data` is
      // the array (or a paginated {data,meta}); tolerate both shapes. Map the
      // backend columns (is_active/gender_restriction/building_number) into the
      // status/dormitory_type/location fields the pages read.
      return rows.map(mapDormitory) as Dormitory[];
    },
  });
}

export function useDormitory(id: string) {
  return useQuery({
    queryKey: ["dormitory", id],
    queryFn: async () => {
      const { data } = await backendApi.get(`/boarding/dormitories/${id}`);
      return data?.data ?? data ?? null;
    },
    enabled: !!id,
  });
}

export function useCreateDormitory() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (dormitory: Partial<Dormitory>) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "create", "dormitories");

      const { data } = await backendApi.post(
        "/boarding/dormitories",
        toDormitoryDtoPayload(dormitory),
      );

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "dormitory.created",
        entityType: "dormitory",
        entityId: (data?.data ?? data)?.id,
        details: { name: dormitory.name },
      });

      return data?.data ?? data;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["dormitories"] });
      toast({ title: "Dormitory created successfully" });
    },
    onError: () => {
      toast({ title: "Failed to create dormitory", variant: "destructive" });
    },
  })
}

export function useUpdateDormitory() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { profile } = useAuth();

  return useMutation({
    // The caller (AddDormitoryDialog) passes an explicit { id, data } envelope.
    // Map `data` through toDormitoryDtoPayload so gender→gender_restriction runs
    // and the PATCH body stays flat/whitelisted (no nested `data` key that the
    // forbidNonWhitelisted ValidationPipe would 400 on).
    mutationFn: async ({ id, data: dormitory }: { id: string; data: Partial<Dormitory> & { gender?: string } }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "update", "dormitories", id);

      const { data } = await backendApi.patch(
        `/boarding/dormitories/${id}`,
        toDormitoryDtoPayload(dormitory),
      );

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "dormitory.updated",
        entityType: "dormitory",
        entityId: id,
        details: { name: dormitory.name },
      });

      return data?.data ?? data;
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["dormitories"] }),
        queryClient.invalidateQueries({ queryKey: ["dormitory"] }),
      ]);
      toast({ title: "Dormitory updated successfully" });
    },
    onError: () => {
      toast({ title: "Failed to update dormitory", variant: "destructive" });
    },
  });
}

export function useDormitoryRooms(dormitoryId?: string) {
  return useQuery({
    queryKey: ["dormitory-rooms", dormitoryId],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (dormitoryId) params.append("dormitoryId", dormitoryId);
      const rows = await fetchAllRows<Record<string, unknown>>((after) => {
        const pageParams = new URLSearchParams(params);
        if (after) pageParams.set('after', after);
        return backendApi.get(`/boarding/rooms?${pageParams}`);
      });
      // Map backend `floor_number` → `floor` so the rooms tab renders the floor.
      return rows.map(mapDormitoryRoom) as DormitoryRoom[];
    },
  });
}

export function useCreateRoom() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (room: Partial<DormitoryRoom>) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "create", "dormitory_rooms");

      const { data } = await backendApi.post("/boarding/rooms", room);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "room.created",
        entityType: "dormitory_room",
        entityId: (data?.data ?? data)?.id,
        details: { roomNumber: room.room_number, dormitoryId: room.dormitory_id },
      });

      return data?.data ?? data;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["dormitory-rooms"] });
      toast({ title: "Room created successfully" });
    },
    onError: () => {
      toast({ title: "Failed to create room", variant: "destructive" });
    },
  });
}
