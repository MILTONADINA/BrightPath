import { User, Session } from "@supabase/supabase-js";

export interface Profile {
  id: string;
  tenant_id: string | null;
  school_id: string | null;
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
  isLoading: boolean;
  signUp: (
    email: string,
    password: string,
    fullName: string,
    tenantData: TenantSetupData
  ) => Promise<{ error: Error | null }>;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
  refreshToken: () => Promise<void>;
  refreshUserData: () => Promise<void>;
  hasRole: (role: string) => boolean;
  hasAnyRole: (roles: string[]) => boolean;
  hasPermission: (permission: string) => boolean;
  getRoleHierarchy: () => number;
  getCurrentTenantId: () => string | null;
  getCurrentSchoolId: () => string | null;
  getCurrentUserRoles: () => UserRole[];
}
