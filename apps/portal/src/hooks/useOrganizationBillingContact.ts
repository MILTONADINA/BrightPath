/**
 * Hook to manage organization billing contacts - with authorization
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as financialApi from "@/lib/api/financial";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

export type { OrganizationBillingContact } from "@/lib/api/financial";

export function useOrganizationBillingContact(organizationId?: string) {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  // The backend resolves the billing contact by organization id
  // (GET /finance/organizations/:orgId/billing-contact, orgId must be a UUID).
  // Resolve it from the caller's profile when the page doesn't pass one —
  // prefer the canonical organization_id, fall back to legacy school_id.
  const orgId = organizationId ?? profile?.organization_id ?? profile?.school_id ?? undefined;

  const { data: contact, isLoading, error } = useQuery({
    queryKey: ["org-billing-contact", orgId],
    queryFn: async () => {
      if (!orgId) return null;
      return financialApi.fetchOrganizationBillingContact(orgId);
    },
    enabled: !!orgId,
  });

  const upsertContact = useMutation({
    mutationFn: async (contactData: { billing_contact_name?: string; billing_email?: string; billing_phone?: string; finance_email?: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      if (!orgId) throw new Error("No organization context");
      await requirePermission(profile.id, "update", "billing_contacts");
      const result = await financialApi.upsertOrganizationBillingContact(orgId, {
        name: contactData.billing_contact_name ?? "",
        email: contactData.billing_email ?? "",
        phone: contactData.billing_phone,
      });
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "billing_contact.upserted", entityType: "billing_contact", entityId: orgId, details: { email: contactData.billing_email } });
      return result;
    },
    onSuccess: () => { toast.success("Billing contact updated"); queryClient.invalidateQueries({ queryKey: ["org-billing-contact"] }); },
    onError: (error: Error) => { toast.error(`Failed to update contact: ${error.message}`); },
  });

  return { contact, isLoading, error, upsertContact };
}
