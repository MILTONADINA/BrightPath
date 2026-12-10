import { User, Session } from '@supabase/supabase-js';

export interface Profile {
  id: string;
  tenant_id: string | null;
  /**
   * Legacy column name — points to `organizations.id` despite the name.
   * Kept until backend Q-3 step 7 drops it from the API response.
   * New code should read `organization_id` (or call
   * `getCurrentOrganizationId()` from AuthContext, which prefers it
   * and falls back to `school_id`).
   */
  school_id: string | null;
  /**
   * Canonical organization id going forward — same FK target as
   * `school_id`. Backend started emitting both fields on 2026-05-04
   * (Q-3 expand-contract). Will be the only field once the contract
   * step ships.
   */
  organization_id?: string | null;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  avatar_url: string | null;
  status?: string | null;
  archived_at?: string | null;
  onboarding_complete?: boolean | null;
  gender?: string | null;
  created_at?: string | null;
}

export interface UserRole {
  role:
    | 'platform_admin'
    | 'vendor'
    | 'owner'
    | 'org_admin'
    | 'school_admin'
    | 'admin'
    | 'principal'
    | 'deputy_principal'
    | 'deputy_academics'
    | 'director_of_studies'
    | 'senior_master'
    | 'vice_chancellor'
    | 'deputy_vice_chancellor'
    | 'registrar'
    | 'dean'
    | 'hod'
    | 'department_chair'
    | 'exam_officer'
    | 'bursar'
    | 'finance'
    | 'class_teacher'
    | 'teacher'
    | 'lecturer'
    | 'professor'
    | 'tvet_principal'
    | 'instructor'
    | 'librarian'
    | 'lab_technician'
    | 'nurse'
    | 'counselor'
    | 'student'
    | 'parent';
}

export interface TenantSetupData {
  schoolName: string;
  countryCode: string;
  currency: string;
  schoolType: string;
}

export interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  roles: UserRole[];
  /**
   * ADR-006 / BP-ACCOUNT-MULTITENANT-001: leaf schools of the principal's
   * current school role grants (GET /auth/roles `grant_schools`). Absent on a
   * provider that has no grant data.
   */
  grantSchools?: readonly string[];
  isLoading: boolean;
  signUp: (
    email: string,
    password: string,
    fullName: string,
    tenantData: TenantSetupData
  ) => Promise<{ error: Error | null }>;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signOut: (options?: { forced?: boolean }) => Promise<void>;
  refreshToken: () => Promise<void>;
  refreshUserData: () => Promise<void>;
  hasRole: (role: string) => boolean;
  hasAnyRole: (roles: string[]) => boolean;
  hasPermission: (permission: string) => boolean;
  getCurrentTenantId: () => string | null;
  /**
   * @deprecated Prefer `getCurrentOrganizationId()`. Both return the
   * same value during the Q-3 transition; this alias will be removed
   * after the backend drops the legacy `school_id` field.
   */
  getCurrentSchoolId: () => string | null;
  /**
   * Canonical organization id — prefers profile.organization_id, falls back
   * to school_id, then to the single grant school (several -> null).
   */
  getCurrentOrganizationId: () => string | null;
  getCurrentUserRoles: () => UserRole[];
}
