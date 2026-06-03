/**
 * Inventory Hooks
 * 
 * React Query hooks for inventory management
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import {
    fetchInventoryItems,
    createInventoryItem,
    updateInventoryItem,
    deleteInventoryItem,
    type NewInventoryItem,
    type InventoryItem,
} from '@/lib/api/inventory';
import { logAuditEvent } from "@/lib/audit/auditLogger";
import { requirePermission } from "@/lib/authorization/checkPermissions";

export function useInventoryItems() {
    const { profile } = useAuth();

    return useQuery({
        queryKey: ['inventory-items', profile?.tenant_id],
        queryFn: () => {
            if (!profile?.tenant_id) throw new Error('No tenant context');
            return fetchInventoryItems(profile.tenant_id);
        },
        enabled: !!profile?.tenant_id,
        staleTime: 5 * 60 * 1000,
    });
}

export function useCreateInventoryItem() {
    const { profile } = useAuth();
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (item: NewInventoryItem) => {
            if (!profile?.tenant_id || !profile?.id) throw new Error('Not authenticated');
            
            await requirePermission(profile.id, "create", "inventory_item");
            
            const result = await createInventoryItem(item, profile.tenant_id);

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "inventory_item.created",
                entityType: "inventory_item",
                entityId: result?.id,
                details: { name: item.name },
            });

            return result;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['inventory-items'] });
            toast.success('Item added successfully');
        },
        onError: (error: Error) => {
            toast.error(`Error adding item: ${error.message}`);
        },
    });
}

export function useUpdateInventoryItem() {
    const { profile } = useAuth();
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ id, updates }: { id: string; updates: Partial<InventoryItem> }) => {
            if (!profile?.tenant_id || !profile?.id) throw new Error('Not authenticated');

            await requirePermission(profile.id, "update", "inventory_item", id);

            const result = await updateInventoryItem(id, updates);

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "inventory_item.updated",
                entityType: "inventory_item",
                entityId: id,
                details: { updates },
            });

            return result;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['inventory-items'] });
            toast.success('Item updated successfully');
        },
        onError: (error: Error) => {
            toast.error(`Error updating item: ${error.message}`);
        },
    });
}

export function useDeleteInventoryItem() {
    const { profile } = useAuth();
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (id: string) => {
             if (!profile?.tenant_id || !profile?.id) throw new Error('Not authenticated');

            await requirePermission(profile.id, "delete", "inventory_item", id);

            const result = await deleteInventoryItem(id);

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "inventory_item.deleted",
                entityType: "inventory_item",
                entityId: id,
            });

            return result;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['inventory-items'] });
            toast.success('Item deleted successfully');
        },
        onError: (error: Error) => {
            toast.error(`Error deleting item: ${error.message}`);
        },
    });
}
