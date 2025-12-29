/**
 * Subject Catalog Hooks
 * Managing institution-level subject definitions
 * Uses the existing 'subjects' table
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';

// Types matching existing database schema
export interface Subject {
    id: string;
    tenant_id: string;
    code: string; // Maps to subject_code in UI
    name: string;
    description?: string;
    category: 'core' | 'elective' | 'co-curricular';
    is_active: boolean;
    created_at: string;
    updated_at: string;
}

// Mapped type for UI
export interface SubjectWithUI extends Subject {
    subject_code: string; // Alias for code
    is_core: boolean; // Derived from category === 'core'
    applicable_levels?: string[]; // Not in DB yet, placeholder
}

// Simplified Option Group - uses existing category system
export interface OptionGroup {
    id: string;
    category: string;
    subjects_count: number;
}

export interface CreateSubjectInput {
    code: string;
    name: string;
    description?: string;
    category: 'core' | 'elective' | 'co-curricular';
    is_active?: boolean;
}

// Alias for UI compatibility - now includes full category support
export interface CreateSubjectUIInput {
    subject_code: string;
    name: string;
    description?: string;
    category: 'core' | 'elective' | 'co-curricular';
}

// ============ SUBJECTS ============

export const useSubjects = () => {
    const { profile } = useAuth();
    
    return useQuery({
        queryKey: ['subjects', profile?.tenant_id],
        queryFn: async () => {
            const { data, error } = await supabase
                .from('subjects')
                .select('*')
                .eq('tenant_id', profile?.tenant_id)
                .order('name');

            if (error) throw error;
            
            // Transform to UI format
            return (data || []).map((subject) => ({
                ...subject,
                subject_code: subject.code, // Alias
                is_core: subject.category === 'core',
                applicable_levels: [], // Placeholder for future
            })) as SubjectWithUI[];
        },
        enabled: !!profile?.tenant_id,
    });
};

export const useCreateSubject = () => {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async (input: CreateSubjectUIInput) => {
            const { data, error } = await supabase
                .from('subjects')
                .insert({
                    code: input.subject_code,
                    name: input.name,
                    description: input.description,
                    category: input.category,
                    is_active: true,
                    tenant_id: profile?.tenant_id,
                })
                .select()
                .single();

            if (error) throw error;
            return data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['subjects'] });
            toast.success('Subject created successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to create subject: ${error.message}`);
        },
    });
};

export const useUpdateSubject = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ id, data }: { id: string; data: Partial<CreateSubjectUIInput> }) => {
            const updateData: Record<string, unknown> = {};
            if (data.subject_code) updateData.code = data.subject_code;
            if (data.name) updateData.name = data.name;
            if (data.description !== undefined) updateData.description = data.description;
            if (data.category) updateData.category = data.category;

            const { data: result, error } = await supabase
                .from('subjects')
                .update(updateData)
                .eq('id', id)
                .select()
                .single();

            if (error) throw error;
            return result;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['subjects'] });
            toast.success('Subject updated successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to update subject: ${error.message}`);
        },
    });
};

export const useDeleteSubject = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (id: string) => {
            const { error } = await supabase
                .from('subjects')
                .delete()
                .eq('id', id);

            if (error) throw error;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['subjects'] });
            toast.success('Subject deleted successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to delete subject: ${error.message}`);
        },
    });
};

// ============ OPTION GROUPS (Categories) ============
// Since the subjects table uses a 'category' column, we aggregate by category

export const useOptionGroups = () => {
    const { profile } = useAuth();
    
    return useQuery({
        queryKey: ['subject-categories', profile?.tenant_id],
        queryFn: async () => {
            // Get distinct categories and their counts
            const { data, error } = await supabase
                .from('subjects')
                .select('category')
                .eq('tenant_id', profile?.tenant_id);

            if (error) throw error;
            
            // Aggregate by category
            const categoryMap = new Map<string, number>();
            (data || []).forEach((s) => {
                if (s.category) {
                    categoryMap.set(s.category, (categoryMap.get(s.category) || 0) + 1);
                }
            });

            return Array.from(categoryMap.entries()).map(([category, count]) => ({
                id: category,
                category,
                subjects_count: count,
            })) as OptionGroup[];
        },
        enabled: !!profile?.tenant_id,
    });
};

// These mutations are simplified since categories are stored in subjects table
export const useCreateOptionGroup = () => {
    return useMutation({
        mutationFn: async () => {
            // No-op - categories are managed via subject creation
            return null;
        },
        onSuccess: () => {
            toast.success('Categories are managed via subject creation');
        },
    });
};

export const useUpdateOptionGroup = () => {
    return useMutation({
        mutationFn: async () => {
            // No-op
            return null;
        },
    });
};

export const useDeleteOptionGroup = () => {
    return useMutation({
        mutationFn: async () => {
            // No-op
            return null;
        },
    });
};

