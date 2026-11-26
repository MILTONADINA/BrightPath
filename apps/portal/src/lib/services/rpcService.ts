/**
 * RPC Service - Abstracts Supabase RPC operations
 * Part of the service layer pattern: Component → Hook → API → Service → Supabase
 */


import { backendApi } from "@/lib/api/backendApi";
import type { InstitutionLevel } from "@/lib/constants/institution-levels";

/**
 * Initialize tenant for standalone school signup
 */
export async function initializeTenantForSignup(params: {
  schoolName: string;
  countryCode: string;
  currency: string;
  schoolType: string;
  /** schools.level of the new leaf; never derived from schoolType. */
  institutionLevel?: InstitutionLevel;
  fullName: string;
  email: string;
  timezone?: string;
}) {
  const slug = params.schoolName
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  const response = await backendApi.post("/organization/initialize", {
    setupType: "standalone",
    orgName: params.schoolName,
    slug,
    countryPresetId: params.countryCode,
    currency: params.currency,
    schoolType: params.schoolType,
    ...(params.institutionLevel ? { institutionLevel: params.institutionLevel } : {}),
    timezone: params.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone,
    locale: "en",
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
  timezone?: string;
}) {
  const slug = params.organizationName
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  const response = await backendApi.post("/organization/initialize", {
    setupType: "group",
    orgName: params.organizationName,
    slug,
    countryPresetId: params.countryCode,
    currency: params.currency,
    timezone: params.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone,
    locale: "en",
    principalName: params.fullName,
    email: params.email,
  });
  return response.data;
}

