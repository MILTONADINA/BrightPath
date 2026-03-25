/**
 * RPC Service - Abstracts Supabase RPC operations
 * Part of the service layer pattern: Component → Hook → API → Service → Supabase
 */

import { supabase } from "@/integrations/supabase/client";
import { backendApi } from "@/lib/api/backendApi";

/**
 * Initialize tenant for standalone school signup
 */
export async function initializeTenantForSignup(params: {
  schoolName: string;
  countryCode: string;
  currency: string;
  schoolType: string;
  fullName: string;
  email: string;
}) {
  const response = await backendApi.post("/organization/initialize", {
    setupType: "standalone",
    schoolName: params.schoolName,
    countryCode: params.countryCode,
    currency: params.currency,
    schoolType: params.schoolType,
    principalName: params.fullName,
    email: params.email,
  });
  return response.data;
}

/**
 * Initialize tenant for group/organization signup
 */
export async function initializeTenantForGroupSignup(params: {
  organizationName: string;
  countryCode: string;
  currency: string;
  fullName: string;
  email: string;
}) {
  const response = await backendApi.post("/organization/initialize", {
    setupType: "group",
    orgName: params.organizationName,
    countryCode: params.countryCode,
    currency: params.currency,
    principalName: params.fullName,
    email: params.email,
  });
  return response.data;
}


