/**
 * Email Whitelist Hook
 * Manages pre-approved institutional emails for staff and students
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { backendApi } from "@/lib/backend-api";
import { fetchAllRows } from "@/lib/api/pagination";

export interface EmailWhitelist {
  id: string;
  email: string;
  user_type: string;
  first_name: string;
  last_name: string;
  used: boolean;
  used_at: string | null;
  expires_at: string | null;
  created_at: string;
  tenant_id?: string;
  school_id?: string;
  approved_by?: string;
}

export interface CreateEmailWhitelistInput {
  email: string;
  user_type: string;
  first_name: string;
  last_name: string;
  expires_days?: string;
}

/**
 * Fetch whitelisted emails for the current tenant
 */
export function useEmailWhitelist() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["email_whitelist", profile?.tenant_id],
    queryFn: async () => {
      return fetchAllRows<EmailWhitelist>((after) =>
        backendApi.get("/admin/email-whitelist", {
          params: { limit: 100, after },
        }),
        { resource: "Email allowlist", maxRows: 10_000 },
      );
    },
    enabled: !!profile?.tenant_id,
  });
}

/**
 * Add an email to the whitelist
 */
export function useAddEmailWhitelist() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: CreateEmailWhitelistInput) => {
      if (!profile?.tenant_id) {
        throw new Error("Missing tenant information");
      }

      const expiresAt = input.expires_days
        ? new Date(Date.now() + parseInt(input.expires_days) * 24 * 60 * 60 * 1000).toISOString()
        : null;

      const { data } = await backendApi.post<EmailWhitelist>("/admin/email-whitelist", {
        email: input.email,
        user_type: input.user_type,
        first_name: input.first_name,
        last_name: input.last_name,
        expires_at: expiresAt,
      });

      return data;
    },
    onSuccess: () => {
      return queryClient.invalidateQueries({ queryKey: ["email_whitelist"] });
    },
  });
}

/**
 * Delete an email from the whitelist
 */
export function useDeleteEmailWhitelist() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      await backendApi.delete(`/admin/email-whitelist/${id}`);
    },
    onSuccess: () => {
      return queryClient.invalidateQueries({ queryKey: ["email_whitelist"] });
    },
  });
}
