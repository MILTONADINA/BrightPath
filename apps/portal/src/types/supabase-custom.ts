import { Database } from '@/integrations/supabase/types';
import { SupabaseClient } from '@supabase/supabase-js';

// Define the missing table structure
export interface PrincipalTransferRequest {
    id: string;
    tenant_id: string;
    school_id: string;
    current_principal_id?: string | null;
    requested_principal_id: string;
    requested_by: string;
    status: 'pending' | 'approved' | 'rejected' | 'completed';
    reason?: string | null;
    rejection_reason?: string | null;
    reviewed_by?: string | null;
    reviewed_at?: string | null;
    created_at: string;
    updated_at?: string;
}

export interface RoleAssignmentAudit {
    id: string;
    tenant_id: string;
    user_id: string;
    role: string;
    action: 'granted' | 'revoked';
    school_id?: string;
    granted_by: string;
    reason?: string;
    created_at: string;
}

// Extend the Database interface to include the missing tables
export type CustomDatabase = Database & {
    public: {
        Tables: Database['public']['Tables'] & {
            principal_transfer_requests: {
                Row: PrincipalTransferRequest;
                Insert: Partial<PrincipalTransferRequest>;
                Update: Partial<PrincipalTransferRequest>;
            };
            role_assignment_audit: {
                Row: RoleAssignmentAudit;
                Insert: Partial<RoleAssignmentAudit>;
                Update: Partial<RoleAssignmentAudit>;
            };
        };
        Views: Database['public']['Views'];
        Functions: Database['public']['Functions'];
        Enums: Database['public']['Enums'];
        CompositeTypes: Database['public']['CompositeTypes'];
    };
};

// Typed client helper
export type TypedSupabaseClient = SupabaseClient<CustomDatabase>;
