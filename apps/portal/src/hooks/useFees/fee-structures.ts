/**
 * Fees - fee structures and academic years
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as financialApi from '@/lib/api/financial';
import { useAuth } from '@/contexts/AuthContext';
import { prodConsole } from '@/lib/production-logger';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';
import type { FeeStructure, FeeStats } from './types';

type FeeStructureInsert = financialApi.FeeStructureInsert;
// INV-MONEY-002: the WRITE shape, whose `amount` is an exact decimal string —
// not the read-side FeeStructure row (whose amount the mapper converts to a
// number for display math). Typing the patch as the read row let a JSON number
// reach @IsExactMoney, which rejects it outright.
type FeeStructurePatch = Partial<financialApi.CreateFeeStructureInput>;

export function useAcademicYearsDirect() {
    const { profile } = useAuth();
    return useQuery({
        queryKey: ['academic-years-direct', profile?.tenant_id],
        queryFn: async () => {
            if (!profile?.tenant_id) return [];
            // Academic-year outages must not unlock fee forms with an invented
            // empty selector state (INV-TRUTH-001).
            return financialApi.fetchAcademicYears(profile.tenant_id);
        },
        enabled: !!profile?.tenant_id,
    });
}

export function useFeeStructures() {
    const { profile } = useAuth();
    return useQuery({
        queryKey: ['fee-structures', profile?.tenant_id],
        queryFn: async () => {
            if (!profile?.tenant_id) return [];
            try {
                const data = await financialApi.fetchFeeStructures();
                return (data || []).map(d => ({ ...d, description: d.name })) as FeeStructure[];
            } catch (error) {
                prodConsole.error("Error fetching fee_structures:", error);
                throw error;
            }
        },
        enabled: !!profile?.tenant_id,
    });
}

export function useCreateFeeStructure() {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async (data: Omit<FeeStructureInsert, 'tenant_id'>) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
            if (!data.academic_year_id) throw new Error("Academic Year ID is required");

            await requirePermission(profile.id, "create", "fee_structures");

            const result = await financialApi.createFeeStructure({
                academic_year_id: data.academic_year_id,
                name: data.name,
                category: data.category as financialApi.FeeStructure['category'],
                amount: data.amount,
                billing_frequency: data.billing_frequency as financialApi.FeeStructure['billing_frequency'],
                grade_level_id: data.grade_level_id ?? undefined,
                is_mandatory: data.is_mandatory ?? undefined,
                is_active: data.is_active ?? undefined,
            });

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "fee_structure.created",
                entityType: "fee_structure",
                entityId: result?.id,
                details: { name: data.name, category: data.category },
            });

            return result;
        },
        onSuccess: () => {
            return queryClient.invalidateQueries({ queryKey: ['fee-structures'] });
        }
    });
}

export function useUpdateFeeStructure() {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async ({ id, data }: { id: string; data: FeeStructurePatch }) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            await requirePermission(profile.id, "update", "fee_structures", id);

            const result = await financialApi.updateFeeStructure(id, data);

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "fee_structure.updated",
                entityType: "fee_structure",
                entityId: id,
                details: { updates: Object.keys(data) },
            });

            return result;
        },
        onSuccess: () => {
            return queryClient.invalidateQueries({ queryKey: ['fee-structures'] });
        }
    });
}

export function useDeleteFeeStructure() {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async (id: string) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            await requirePermission(profile.id, "delete", "fee_structures", id);

            await financialApi.deleteFeeStructure(id);

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "fee_structure.deleted",
                entityType: "fee_structure",
                entityId: id,
                details: { deleted: true },
            });
        },
        onSuccess: () => {
            return queryClient.invalidateQueries({ queryKey: ['fee-structures'] });
        }
    });
}

// Aliases for backwards compatibility
export const useFeeProfiles = useFeeStructures;
export const useCreateFeeProfile = useCreateFeeStructure;
export const useUpdateFeeProfile = useUpdateFeeStructure;
export const useDeleteFeeProfile = useDeleteFeeStructure;
export const useFees = useFeeStructures;

export function useFeeStats() {
    const { profile } = useAuth();

    return useQuery({
        queryKey: ['fee-stats', profile?.tenant_id],
        queryFn: async (): Promise<FeeStats> => {
            if (!profile?.tenant_id) {
                // No tenant → no ledger → no currency to name (never guess one).
                return { currency: null, totalInvoiced: '0.00', totalCollected: '0.00', totalOutstanding: '0.00', collectionRate: 0, invoiceCount: 0, paidInvoices: 0, pendingInvoices: 0, overdueInvoices: 0 };
            }
            return financialApi.getFeeStats(profile.tenant_id);
        },
        enabled: !!profile?.tenant_id,
    });
}
