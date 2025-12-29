/**
 * Tertiary Exam Management Hooks
 * For university/college exam periods, registrations, timetables, venues
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Tables, TablesInsert, TablesUpdate } from '@/types/database.types';
import { toast } from 'sonner';

// =====================================================
// EXAM PERIODS
// =====================================================

export const useExamPeriods = (semesterId?: string) => {
    return useQuery({
        queryKey: ['exam-periods', semesterId],
        queryFn: async () => {
            let query = supabase
                .from('exam_periods')
                .select(`
          *,
          semester:semesters(semester_name, academic_year_id)
        `)
                .order('start_date', { ascending: false });

            if (semesterId) {
                query = query.eq('semester_id', semesterId);
            }

            const { data, error } = await query;
            if (error) throw error;
            return data;
        },
    });
};

export const useCreateExamPeriod = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (period: TablesInsert<'exam_periods'>) => {
            const { data, error } = await supabase
                .from('exam_periods')
                .insert(period)
                .select()
                .single();

            if (error) throw error;
            return data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['exam-periods'] });
            toast.success('Exam period created');
        },
    });
};

// =====================================================
// STUDENT EXAM REGISTRATIONS
// =====================================================

export const useExamRegistrations = (examPeriodId?: string, studentId?: string) => {
    return useQuery({
        queryKey: ['exam-registrations', examPeriodId, studentId],
        queryFn: async () => {
            let query = supabase
                .from('student_exam_registrations')
                .select(`
          *,
          exam_period:exam_periods(*),
          course_registration:student_course_registrations(
            *,
            course_offering:course_offerings(
              *,
              course:courses(course_code, course_title)
            )
          ),
          student:students(first_name, last_name, admission_number)
        `)
                .order('registration_date', { ascending: false });

            if (examPeriodId) {
                query = query.eq('exam_period_id', examPeriodId);
            }
            if (studentId) {
                query = query.eq('student_course_registration.student_id', studentId);
            }

            const { data, error } = await query;
            if (error) throw error;
            return data;
        },
    });
};

export const useRegisterForExam = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (registration: TablesInsert<'student_exam_registrations'>) => {
            const { data, error } = await supabase
                .from('student_exam_registrations')
                .insert(registration)
                .select()
                .single();

            if (error) throw error;
            return data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['exam-registrations'] });
            toast.success('Registered for exam');
        },
    });
};

// =====================================================
// EXAM TIMETABLE
// =====================================================

export const useTertiaryExamTimetable = (examPeriodId?: string) => {
    return useQuery({
        queryKey: ['tertiary-exam-timetable', examPeriodId],
        queryFn: async () => {
            let query = supabase
                .from('tertiary_exam_timetable')
                .select(`
          *,
          exam_period:exam_periods(*),
          course_offering:course_offerings(
            *,
            course:courses(course_code, course_title)
          ),
          venue_allocations:exam_venue_allocations(
            *,
            venue:exam_venues(*)
          ),
          invigilators:tertiary_exam_invigilators(
            *,
            staff:staff(first_name, last_name)
          )
        `)
                .order('exam_date', { ascending: true });

            if (examPeriodId) {
                query = query.eq('exam_period_id', examPeriodId);
            }

            const { data, error } = await query;
            if (error) throw error;
            return data;
        },
    });
};

export const useCreateExamTimetableEntry = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (entry: TablesInsert<'tertiary_exam_timetable'>) => {
            const { data, error } = await supabase
                .from('tertiary_exam_timetable')
                .insert(entry)
                .select()
                .single();

            if (error) throw error;
            return data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['tertiary-exam-timetable'] });
            toast.success('Exam scheduled');
        },
    });
};

// =====================================================
// EXAM VENUES
// =====================================================

export const useExamVenues = () => {
    return useQuery({
        queryKey: ['exam-venues'],
        queryFn: async () => {
            const { data, error } = await supabase
                .from('exam_venues')
                .select('*')
                .eq('is_active', true)
                .order('venue_name');

            if (error) throw error;
            return data;
        },
    });
};

export const useCreateExamVenue = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (venue: TablesInsert<'exam_venues'>) => {
            const { data, error } = await supabase
                .from('exam_venues')
                .insert(venue)
                .select()
                .single();

            if (error) throw error;
            return data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['exam-venues'] });
            toast.success('Exam venue created');
        },
    });
};

// =====================================================
// EXAM INVIGILATORS
// =====================================================

export const useExamInvigilators = (timetableId?: string) => {
    return useQuery({
        queryKey: ['exam-invigilators', timetableId],
        queryFn: async () => {
            let query = supabase
                .from('tertiary_exam_invigilators')
                .select(`
          *,
          staff:staff(first_name, last_name, email),
          venue:exam_venues(venue_name)
        `)
                .order('assigned_date', { ascending: false });

            if (timetableId) {
                query = query.eq('tertiary_exam_timetable_id', timetableId);
            }

            const { data, error } = await query;
            if (error) throw error;
            return data;
        },
    });
};

export const useAssignInvigilator = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (assignment: TablesInsert<'tertiary_exam_invigilators'>) => {
            const { data, error } = await supabase
                .from('tertiary_exam_invigilators')
                .insert(assignment)
                .select()
                .single();

            if (error) throw error;
            return data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['exam-invigilators'] });
            toast.success('Invigilator assigned');
        },
    });
};
