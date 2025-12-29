import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { backendApi } from '@/lib/backend-api';
import { toast } from 'sonner';

export interface Student {
    id: string;
    admission_number: string;
    first_name: string;
    middle_name?: string;
    last_name: string;
    preferred_name?: string;
    date_of_birth?: string;
    gender?: string;
    nationality?: string;
    national_id?: string;
    email?: string;
    phone?: string;
    special_needs?: string;
    address?: string;
    emergency_contact?: string;
    emergency_phone?: string;
    enrollment_date?: string;
    status?: 'active' | 'inactive' | 'graduated' | 'transferred' | 'withdrawn';
    current_class_id?: string;
    created_at: string;
    updated_at: string;
    student_enrollments?: {
        classes?: {
            id: string;
            name: string;
        };
    }[];
}

export interface CreateStudentInput {
    // Personal Information
    first_name: string;
    middle_name?: string;
    last_name: string;
    preferred_name?: string;
    admission_number: string;
    date_of_birth?: string;
    gender?: string;
    nationality?: string;
    national_id?: string;
    email?: string;
    phone?: string;
    special_needs?: string;
    enrollment_date?: string;
    status?: 'active' | 'inactive' | 'graduated' | 'transferred' | 'withdrawn';
    current_class_id?: string;

    // Guardian Information (Structured)
    guardian_title?: string;
    guardian_first_name?: string;
    guardian_last_name?: string;
    guardian_phone?: string;
    guardian_phone_secondary?: string;
    guardian_email?: string;
    guardian_address?: string;
    guardian_occupation?: string;
    guardian_employer?: string;
    guardian_relationship?: string;

    // Medical Information (Structured)
    blood_group?: string;
    genotype?: string;
    known_allergies?: string;
    current_medications?: string;
    medical_conditions?: string;
    disabilities?: string;
    insurance_provider?: string;
    insurance_policy_number?: string;
    emergency_medical_contact?: string;
    special_dietary_requirements?: string;

    // Academic Assignment
    class_id?: string;
    academic_year_id?: string;
    organization_id?: string;
    tenant_id?: string;
}

export type UpdateStudentInput = Partial<CreateStudentInput>;

export function useStudents() {
    const queryClient = useQueryClient();

    // Fetch all students
    const query = useQuery({
        queryKey: ['students'],
        queryFn: async () => {
            const response = await backendApi.get<Student[]>('/students');
            return response.data;
        },
    });

    // Fetch single student
    const useStudent = (id: string) => {
        return useQuery({
            queryKey: ['students', id],
            queryFn: async () => {
                const response = await backendApi.get<Student>(`/students/${id}`);
                return response.data;
            },
            enabled: !!id,
        });
    };

    // Create student
    const createMutation = useMutation({
        mutationFn: async (data: CreateStudentInput) => {
            const response = await backendApi.post<Student>('/students', data);
            return response.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['students'] });
            toast.success('Student created successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to create student: ${error.message}`);
        },
    });

    // Update student
    const updateMutation = useMutation({
        mutationFn: async ({ id, data }: { id: string; data: UpdateStudentInput }) => {
            const response = await backendApi.patch<Student>(`/students/${id}`, data);
            return response.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['students'] });
            toast.success('Student updated successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to update student: ${error.message}`);
        },
    });

    // Delete student
    const deleteMutation = useMutation({
        mutationFn: async (id: string) => {
            await backendApi.delete(`/students/${id}`);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['students'] });
            toast.success('Student deleted successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to delete student: ${error.message}`);
        },
    });

    return {
        students: Array.isArray(query.data) ? query.data : [],
        isLoading: query.isLoading,
        error: query.error,
        useStudent,
        createStudent: createMutation.mutate,
        updateStudent: updateMutation.mutate,
        deleteStudent: deleteMutation.mutate,
        isCreating: createMutation.isPending,
        isUpdating: updateMutation.isPending,
        isDeleting: deleteMutation.isPending,
    };
}
