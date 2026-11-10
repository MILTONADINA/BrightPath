/**
 * Boarding - bed allocations and exeat requests
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef } from "react";
import { backendApi } from "@/lib/backend-api";
import { useToast } from "@/hooks/useToast";
import { useAuth } from "@/contexts/AuthContext";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";
import type { BedAllocation, ExeatRequest } from './types';
import { mapExeatRequest } from './mappers';
import { fetchAllRows } from '@/lib/api/pagination';

export function useBedAllocations(filters?: { roomId?: string; studentId?: string; status?: string }) {
  return useQuery({
    queryKey: ["bed-allocations", filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.roomId) params.append("roomId", filters.roomId);
      if (filters?.studentId) params.append("studentId", filters.studentId);
      if (filters?.status) params.append("status", filters.status);
      const rows = await fetchAllRows<BedAllocation>((after) => {
        const pageParams = new URLSearchParams(params);
        if (after) pageParams.set('after', after);
        return backendApi.get(`/boarding/allocations?${pageParams}`);
      });
      // backendApi already unwraps the {success,data} envelope; tolerate a bare
      // array or a paginated {data,meta} so the query never returns undefined.
      return rows;
    },
  });
}

export function useAllocateBed() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (data: { studentId: string; roomId: string; bedNumber: string; startDate: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "create", "bed_allocations");

      const response = await backendApi.post("/boarding/allocations", data);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "bed.allocated",
        entityType: "bed_allocation",
        entityId: (response.data?.data ?? response.data)?.id,
        details: { studentId: data.studentId, roomId: data.roomId },
      });

      return response.data?.data ?? response.data;
    },
    onSuccess: () => {
      void Promise.all([
        queryClient.invalidateQueries({ queryKey: ["bed-allocations"] }),
        queryClient.invalidateQueries({ queryKey: ["boarding-stats"] }),
      ]);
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
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ id, endDate }: { id: string; endDate: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "update", "bed_allocations", id);

      const { data } = await backendApi.post(`/boarding/allocations/${id}/end`, { endDate });

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "bed.allocation_ended",
        entityType: "bed_allocation",
        entityId: id,
        details: { endDate },
      });

      return data?.data ?? data;
    },
    onSuccess: () => {
      void Promise.all([
        queryClient.invalidateQueries({ queryKey: ["bed-allocations"] }),
        queryClient.invalidateQueries({ queryKey: ["boarding-stats"] }),
      ]);
      toast({ title: "Bed allocation ended" });
    },
    onError: () => {
      toast({ title: "Failed to end allocation", variant: "destructive" });
    },
  });
}

export function useExeatRequests(filters?: { studentId?: string; status?: string; fromDate?: string; toDate?: string }) {
  return useQuery({
    queryKey: ["exeat-requests", filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.studentId) params.append("studentId", filters.studentId);
      if (filters?.status) params.append("status", filters.status);
      if (filters?.fromDate) params.append("fromDate", filters.fromDate);
      if (filters?.toDate) params.append("toDate", filters.toDate);
      const rows = await fetchAllRows<Record<string, unknown>>((after) => {
        const pageParams = new URLSearchParams(params);
        if (after) pageParams.set('after', after);
        return backendApi.get(`/boarding/leave-requests?${pageParams}`);
      });
      // backendApi already unwraps the {success,data} envelope; tolerate a bare
      // array or a paginated {data,meta}. Map backend leave_start/leave_end →
      // departure_date/expected_return_date so the page's date reads resolve.
      return rows.map(mapExeatRequest) as ExeatRequest[];
    },
  });
}

export function useCreateExeatRequest() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (request: Partial<ExeatRequest>) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "create", "exeat_requests");

      // Inverse-map the portal ExeatRequest shape to the backend
      // CreateExeatRequestDto: departure_date/expected_return_date →
      // leave_start/leave_end, and send ONLY DTO-allowed keys so the global
      // ValidationPipe (whitelist + forbidNonWhitelisted) doesn't 400 on the
      // client-controlled status/id/actual_return_date fields.
      const body = {
        student_id: request.student_id,
        leave_start: request.departure_date,
        leave_end: request.expected_return_date,
        reason: request.reason,
        ...(request.destination ? { destination: request.destination } : {}),
        ...(request.guardian_contact ? { guardian_contact: request.guardian_contact } : {}),
      };

      const { data } = await backendApi.post("/boarding/leave-requests", body);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "exeat.created",
        entityType: "exeat_request",
        entityId: (data?.data ?? data)?.id,
        details: { studentId: request.student_id },
      });

      return data?.data ?? data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["exeat-requests"] });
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
  const { profile } = useAuth();
  // One intent per user attempt: a retry reuses it; success clears it (FR-012).
  const intentRef = useRef<string | null>(null);

  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "update", "exeat_requests", id);

      intentRef.current ??= crypto.randomUUID();
      const { data } = await backendApi.post(`/boarding/leave-requests/${id}/decision`, {
        decision: "APPROVE",
        intent_id: intentRef.current,
      });

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "exeat.approved",
        entityType: "exeat_request",
        entityId: id,
        details: { approved: true },
      });

      return data?.data ?? data;
    },
    onSuccess: () => {
      intentRef.current = null;
      void queryClient.invalidateQueries({ queryKey: ["exeat-requests"] });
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
  const { profile } = useAuth();
  // One intent per user attempt: a retry reuses it; success clears it (FR-012).
  const intentRef = useRef<string | null>(null);

  return useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "update", "exeat_requests", id);

      intentRef.current ??= crypto.randomUUID();
      const { data } = await backendApi.post(`/boarding/leave-requests/${id}/decision`, {
        decision: "REJECT",
        reason,
        intent_id: intentRef.current,
      });

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "exeat.rejected",
        entityType: "exeat_request",
        entityId: id,
        details: { rejected: true, reason },
      });

      return data?.data ?? data;
    },
    onSuccess: () => {
      intentRef.current = null;
      void queryClient.invalidateQueries({ queryKey: ["exeat-requests"] });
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
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "update", "exeat_requests", id);

      const { data } = await backendApi.post("/boarding/returns", {
        leave_id: id,
        intent_id: crypto.randomUUID(),
        arrived_at: new Date().toISOString(),
      });

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "exeat.return_recorded",
        entityType: "exeat_request",
        entityId: id,
        details: { returned: true },
      });

      return data?.data ?? data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["exeat-requests"] });
      toast({ title: "Return recorded successfully" });
    },
    onError: () => {
      toast({ title: "Failed to record return", variant: "destructive" });
    },
  });
}
