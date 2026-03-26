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

  const { data: contact, isLoading } = useQuery({
    queryKey: ["org-billing-contact", organizationId || profile?.tenant_id],
    queryFn: async () => financialApi.fetchOrganizationBillingContact(organizationId, profile?.tenant_id),
    enabled: !!(organizationId || profile?.tenant_id),
  });

  const upsertContact = useMutation({
    mutationFn: async (contactData: Partial<financialApi.OrganizationBillingContact>) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "billing_contacts");
      const result = await financialApi.upsertOrganizationBillingContact(contactData);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "billing_contact.upserted", entityType: "billing_contact", entityId: contactData.organization_id, details: { email: contactData.contact_email } });
      return result;
    },
    onSuccess: () => { toast.success("Billing contact updated"); queryClient.invalidateQueries({ queryKey: ["org-billing-contact"] }); },
    onError: (error: Error) => { toast.error(`Failed to update contact: ${error.message}`); },
  });

  return { contact, isLoading, upsertContact };
}
