/**
 * Boarding & Hostel Management Hooks
 * K-12 Dorm Management and Tertiary Hostel Management
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Tables, TablesInsert, TablesUpdate } from '@/types/database.types';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';

// =====================================================
// K-12 BOARDING (DORMITORIES)
// =====================================================

// Types
export interface Dormitory {
    id: string;
    tenant_id: string;
    name: string;
    capacity?: number;
    gender?: 'male' | 'female' | 'mixed';
    description?: string;
    warden_id?: string;
    is_active: boolean;
    created_at: string;
    updated_at: string;
    rooms?: { count: number }[];
}

export interface CreateDormitoryInput {
    name: string;
    capacity?: number;
    gender?: 'male' | 'female' | 'mixed';
    description?: string;
    warden_id?: string;
    is_active?: boolean;
}

export const useDormitories = () => {
    const { profile } = useAuth();
    
    return useQuery({
        queryKey: ['dormitories', profile?.tenant_id],
        queryFn: async () => {
            if (!profile?.tenant_id) {
                return [] as Dormitory[];
            }
            
            const { data, error } = await supabase
                .from('dormitories')
                .select(`
          *,
          rooms:dormitory_rooms(count),
          warden:staff!warden_id(
            id,
            profiles(full_name)
          )
        `)
                .eq('tenant_id', profile.tenant_id)
                .order('name');

            if (error) throw error;
            return data as Dormitory[];
        },
        enabled: !!profile?.tenant_id,
    });
};

export const useCreateDormitory = () => {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async (input: CreateDormitoryInput) => {
            if (!profile?.tenant_id) {
                throw new Error('No tenant context');
            }
            
            const { data, error } = await supabase
                .from('dormitories')
                .insert({
                    ...input,
                    tenant_id: profile.tenant_id,
                    is_active: input.is_active ?? true,
                })
                .select()
                .single();

            if (error) throw error;
            return data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['dormitories'] });
            toast.success('Dormitory created successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to create dormitory: ${error.message}`);
        },
    });
};

export const useUpdateDormitory = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ id, data }: { id: string; data: Partial<CreateDormitoryInput> }) => {
            const { data: result, error } = await supabase
                .from('dormitories')
                .update(data)
                .eq('id', id)
                .select()
                .single();

            if (error) throw error;
            return result;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['dormitories'] });
            toast.success('Dormitory updated successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to update dormitory: ${error.message}`);
        },
    });
};

export const useDeleteDormitory = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (id: string) => {
            const { error } = await supabase
                .from('dormitories')
                .delete()
                .eq('id', id);

            if (error) throw error;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['dormitories'] });
            toast.success('Dormitory deleted successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to delete dormitory: ${error.message}`);
        },
    });
};

export const useDormitoryRooms = (dormitoryId?: string) => {
    return useQuery({
        queryKey: ['dormitory-rooms', dormitoryId],
        queryFn: async () => {
            let query = supabase
                .from('dormitory_rooms')
                .select(`
          *,
          dormitory:dormitories(name),
          allocations:bed_allocations(count)
        `)
                .order('room_number');

            if (dormitoryId) {
                query = query.eq('dormitory_id', dormitoryId);
            }

            const { data, error } = await query;
            if (error) throw error;
            return data;
        },
    });
};

export const useBedAllocations = (dormitoryId?: string, studentId?: string) => {
    return useQuery({
        queryKey: ['bed-allocations', dormitoryId, studentId],
        queryFn: async () => {
            let query = supabase
                .from('bed_allocations')
                .select(`
          *,
          room:dormitory_rooms(*),
          student:students(first_name, last_name, admission_number),
          academic_year:academic_years(year_name)
        `)
                .order('created_at', { ascending: false });

            if (dormitoryId) {
                query = query.eq('room.dormitory_id', dormitoryId);
            }
            if (studentId) {
                query = query.eq('student_id', studentId);
            }

            const { data, error } = await query;
            if (error) throw error;
            return data;
        },
    });
};

export const useCreateBedAllocation = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (allocation: TablesInsert<'bed_allocations'>) => {
            const { data, error } = await supabase
                .from('bed_allocations')
                .insert(allocation)
                .select()
                .single();

            if (error) throw error;
            return data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['bed-allocations'] });
            toast.success('Bed allocated successfully');
        },
    });
};

export const useExeatRequests = (status?: string) => {
    return useQuery({
        queryKey: ['exeat-requests', status],
        queryFn: async () => {
            let query = supabase
                .from('exeat_requests')
                .select(`
          *,
          student:students(first_name, last_name, admission_number)
        `)
                .order('created_at', { ascending: false });

            if (status) {
                query = query.eq('status', status);
            }

            const { data, error } = await query;
            if (error) throw error;
            return data;
        },
    });
};

export const useUpdateExeatRequest = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ id, status, approved_by, rejection_reason }: { 
            id: string; 
            status: 'approved' | 'rejected' | 'pending';
            approved_by?: string;
            rejection_reason?: string;
        }) => {
            const updateData: Record<string, unknown> = { 
                status,
                updated_at: new Date().toISOString(),
            };
            
            if (status === 'approved' && approved_by) {
                updateData.approved_by = approved_by;
                updateData.approved_at = new Date().toISOString();
            }
            
            if (status === 'rejected' && rejection_reason) {
                updateData.rejection_reason = rejection_reason;
            }

            const { data, error } = await supabase
                .from('exeat_requests')
                .update(updateData)
                .eq('id', id)
                .select()
                .single();

            if (error) throw error;
            return data;
        },
        onSuccess: (_, { status }) => {
            queryClient.invalidateQueries({ queryKey: ['exeat-requests'] });
            toast.success(`Exeat request ${status}`);
        },
        onError: (error: Error) => {
            toast.error(`Failed to update exeat request: ${error.message}`);
        },
    });
};

export const useApproveExeat = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ id, approved_by }: { id: string; approved_by: string }) => {
            const { data, error } = await supabase
                .from('exeat_requests')
                .update({
                    status: 'approved',
                    approved_by,
                    approved_at: new Date().toISOString(),
                })
                .eq('id', id)
                .select()
                .single();

            if (error) throw error;
            return data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['exeat-requests'] });
            toast.success('Exeat request approved');
        },
        onError: (error: Error) => {
            toast.error(`Failed to approve exeat: ${error.message}`);
        },
    });
};

export const useRejectExeat = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ id, rejection_reason }: { id: string; rejection_reason: string }) => {
            const { data, error } = await supabase
                .from('exeat_requests')
                .update({
                    status: 'rejected',
                    rejection_reason,
                })
                .eq('id', id)
                .select()
                .single();

            if (error) throw error;
            return data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['exeat-requests'] });
            toast.success('Exeat request rejected');
        },
        onError: (error: Error) => {
            toast.error(`Failed to reject exeat: ${error.message}`);
        },
    });
};

// Dormitory Rooms
export const useCreateDormitoryRoom = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (input: {
            dormitory_id: string;
            room_number: string;
            capacity: number;
            floor?: number;
            room_type?: string;
        }) => {
            const { data, error } = await supabase
                .from('dormitory_rooms')
                .insert(input)
                .select()
                .single();

            if (error) throw error;
            return data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['dormitory-rooms'] });
            toast.success('Room created successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to create room: ${error.message}`);
        },
    });
};

// =====================================================
// TERTIARY HOSTELS
// =====================================================

export const useUniversityHostels = () => {
    return useQuery({
        queryKey: ['university-hostels'],
        queryFn: async () => {
            const { data, error } = await supabase
                .from('university_hostels')
                .select(`
          *,
          rooms:hostel_rooms(count)
        `)
                .order('hostel_name');

            if (error) throw error;
            return data;
        },
    });
};

export const useHostelRooms = (hostelId?: string) => {
    return useQuery({
        queryKey: ['hostel-rooms', hostelId],
        queryFn: async () => {
            let query = supabase
                .from('hostel_rooms')
                .select(`
          *,
          hostel:university_hostels(hostel_name),
          allocations:hostel_allocations(count)
        `)
                .order('room_number');

            if (hostelId) {
                query = query.eq('hostel_id', hostelId);
            }

            const { data, error } = await query;
            if (error) throw error;
            return data;
        },
    });
};

export const useHostelAllocations = (studentId?: string) => {
    return useQuery({
        queryKey: ['hostel-allocations', studentId],
        queryFn: async () => {
            let query = supabase
                .from('hostel_allocations')
                .select(`
          *,
          room:hostel_rooms(*),
          student:students(first_name, last_name, admission_number),
          semester:semesters(semester_name)
        `)
                .order('created_at', { ascending: false });

            if (studentId) {
                query = query.eq('student_id', studentId);
            }

            const { data, error } = await query;
            if (error) throw error;
            return data;
        },
    });
};

export const useMessBills = (studentId?: string) => {
    return useQuery({
        queryKey: ['mess-bills', studentId],
        queryFn: async () => {
            let query = supabase
                .from('mess_bills')
                .select(`
          *,
          student:students(first_name, last_name, admission_number)
        `)
                .order('month', { ascending: false });

            if (studentId) {
                query = query.eq('student_id', studentId);
            }

            const { data, error } = await query;
            if (error) throw error;
            return data;
        },
    });
};

export const useCreateMessBill = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (bill: TablesInsert<'mess_bills'>) => {
            const { data, error } = await supabase
                .from('mess_bills')
                .insert(bill)
                .select()
                .single();

            if (error) throw error;
            return data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['mess-bills'] });
            toast.success('Mess bill created');
        },
    });
};
