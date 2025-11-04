/**
 * Hook to manage organization billing contacts
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

export interface OrganizationBillingContact {
  id: string;
  organization_id: string;
  tenant_id: string | null;
  billing_email: string;
  billing_phone: string | null;
  billing_contact_name: string;
  finance_email: string | null;
  notifications_enabled: boolean;
}

export function useOrganizationBillingContact(organizationId?: string) {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  // Fetch billing contact
  const { data: contact, isLoading } = useQuery({
    queryKey: ["org-billing-contact", organizationId || profile?.tenant_id],
    queryFn: async () => {
      const searchId = organizationId || profile?.tenant_id;
      if (!searchId) return null;

      try {
        const { data, error } = await supabase
          .from("organization_billing_contacts" as any)
          .select(`
            id,
            organization_id,
            tenant_id,
            billing_email,
            billing_contact_name,
            billing_phone,
            created_at,
            updated_at
          `)
          .or(`organization_id.eq.${organizationId || ''},tenant_id.eq.${profile?.tenant_id || ''}`)
          .maybeSingle();

        if (error && error.code !== 'PGRST116') {
          import('@/lib/production-logger').then(({ prodConsole }) => {
            prodConsole.warn('Billing contacts table not available:', error);
          });
          return null;
        }

        return (data as any) as OrganizationBillingContact | null;
        } catch (err) {
          import('@/lib/production-logger').then(({ prodConsole }) => {
            prodConsole.warn('Billing contact query failed:', err);
          });
          return null;
        }
    },
    enabled: !!(organizationId || profile?.tenant_id),
  });

  // Upsert billing contact
  const upsertContact = useMutation({
    mutationFn: async (contactData: Partial<OrganizationBillingContact>) => {
      const { data, error } = await supabase
        .from("organization_billing_contacts" as any)
        .upsert(contactData)
        .select()
        .maybeSingle();

      if (error) throw error;
      if (!data) throw new Error("Failed to update billing contact");
      return data;
    },
    onSuccess: () => {
      toast.success("Billing contact updated");
      queryClient.invalidateQueries({ queryKey: ["org-billing-contact"] });
    },
    onError: (error: Error) => {
      toast.error(`Failed to update contact: ${error.message}`);
    },
  });

  return {
    contact,
    isLoading,
    upsertContact,
  };
}
