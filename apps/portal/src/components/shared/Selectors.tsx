/**
 * Reusable Selector Components
 *
 * Common selector components used throughout the application
 */

import Box from "@mui/material/Box";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useStaff } from '@/hooks/queries/useStaff';
import { useQuery } from '@tanstack/react-query';
import { backendApi } from '@/lib/backend-api';

// ============= STAFF SELECTOR =============

interface StaffSelectorProps {
    value?: string;
    onValueChange: (value: string) => void;
    placeholder?: string;
    teachingOnly?: boolean;
    disabled?: boolean;
}

export function StaffSelector({
    value,
    onValueChange,
    placeholder = "Select staff member",
    teachingOnly = false,
    disabled = false
}: StaffSelectorProps) {
    const { data: staff, isLoading } = useStaff({ isTeachingStaff: teachingOnly ? true : undefined });

    return (
        <Select value={value} onValueChange={onValueChange} disabled={disabled || isLoading}>
            <SelectTrigger>
                <SelectValue placeholder={isLoading ? "Loading..." : placeholder} />
            </SelectTrigger>
            <SelectContent>
                {staff?.map((member) => (
                    <SelectItem key={member.id} value={member.id}>
                        {member.users?.profiles?.full_name || member.staff_number}
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
}

// ============= SUBJECT SELECTOR =============

interface SubjectSelectorProps {
    value?: string;
    onValueChange: (value: string) => void;
    placeholder?: string;
    gradeLevelId?: string;
    disabled?: boolean;
}

export function SubjectSelector({
    value,
    onValueChange,
    placeholder = "Select subject",
    gradeLevelId,
    disabled = false
}: SubjectSelectorProps) {
    const { data: subjects, isLoading } = useQuery({
        queryKey: ['subjects', gradeLevelId],
        queryFn: async () => {
            const params = new URLSearchParams();
            if (gradeLevelId) params.append('grade_level_id', gradeLevelId);
            const response = await backendApi.get(`/subjects?${params.toString()}`);
            return response.data || [];
        },
    });

    return (
        <Select value={value} onValueChange={onValueChange} disabled={disabled || isLoading}>
            <SelectTrigger>
                <SelectValue placeholder={isLoading ? "Loading..." : placeholder} />
            </SelectTrigger>
            <SelectContent>
                {subjects?.map((subject) => (
                    <SelectItem key={subject.id} value={subject.id}>
                        {subject.name} {subject.code && `(${subject.code})`}
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
}

// ============= CLASS SELECTOR =============

interface ClassSelectorProps {
    value?: string;
    onValueChange: (value: string) => void;
    placeholder?: string;
    gradeLevelId?: string;
    academicYearId?: string;
    disabled?: boolean;
}

export function ClassSelector({
    value,
    onValueChange,
    placeholder = "Select class",
    gradeLevelId,
    academicYearId,
    disabled = false
}: ClassSelectorProps) {
    const { data: classes, isLoading } = useQuery({
        queryKey: ['classes', gradeLevelId, academicYearId],
        queryFn: async () => {
            const params = new URLSearchParams();
            if (gradeLevelId) params.append('grade_level_id', gradeLevelId);
            if (academicYearId) params.append('academic_year_id', academicYearId);
            const response = await backendApi.get(`/classes?${params.toString()}`);
            return response.data || [];
        },
    });

    return (
        <Select value={value} onValueChange={onValueChange} disabled={disabled || isLoading}>
            <SelectTrigger>
                <SelectValue placeholder={isLoading ? "Loading..." : placeholder} />
            </SelectTrigger>
            <SelectContent>
                {classes?.map((cls) => (
                    <SelectItem key={cls.id} value={cls.id}>
                        {cls.name} - {cls.grade_levels?.name}
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
}

// ============= HOUSE SELECTOR =============

interface HouseSelectorProps {
    value?: string;
    onValueChange: (value: string) => void;
    placeholder?: string;
    disabled?: boolean;
}

export function HouseSelector({
    value,
    onValueChange,
    placeholder = "Select house",
    disabled = false
}: HouseSelectorProps) {
    const { data: houses, isLoading } = useQuery({
        queryKey: ['houses'],
        queryFn: async () => {
            const response = await backendApi.get('/houses');
            return response.data || [];
        },
    });

    return (
        <Select value={value} onValueChange={onValueChange} disabled={disabled || isLoading}>
            <SelectTrigger>
                <SelectValue placeholder={isLoading ? "Loading..." : placeholder} />
            </SelectTrigger>
            <SelectContent>
                {houses?.map((house) => (
                    <SelectItem key={house.id} value={house.id}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <Box
                                sx={{ width: '0.75rem', height: '0.75rem', borderRadius: '50%' }}
                                style={{ backgroundColor: house.color }}
                            />
                            {house.name}
                        </Box>
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
}

// ============= ACADEMIC YEAR SELECTOR =============

interface AcademicYearSelectorProps {
    value?: string;
    onValueChange: (value: string) => void;
    placeholder?: string;
    currentOnly?: boolean;
    disabled?: boolean;
}

export function AcademicYearSelector({
    value,
    onValueChange,
    placeholder = "Select academic year",
    currentOnly = false,
    disabled = false
}: AcademicYearSelectorProps) {
    const { data: years, isLoading } = useQuery({
        queryKey: ['academic-years', currentOnly],
        queryFn: async () => {
            const params = new URLSearchParams();
            if (currentOnly) params.append('is_current', 'true');
            const response = await backendApi.get(`/academic-years?${params.toString()}`);
            return response.data || [];
        },
    });

    return (
        <Select value={value} onValueChange={onValueChange} disabled={disabled || isLoading}>
            <SelectTrigger>
                <SelectValue placeholder={isLoading ? "Loading..." : placeholder} />
            </SelectTrigger>
            <SelectContent>
                {years?.map((year) => (
                    <SelectItem key={year.id} value={year.id}>
                        {year.name} {year.is_current && '(Current)'}
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
}

// ============= TERM SELECTOR =============

interface TermSelectorProps {
    value?: string;
    onValueChange: (value: string) => void;
    placeholder?: string;
    academicYearId?: string;
    currentOnly?: boolean;
    disabled?: boolean;
}

export function TermSelector({
    value,
    onValueChange,
    placeholder = "Select term",
    academicYearId,
    currentOnly = false,
    disabled = false
}: TermSelectorProps) {
    const { data: terms, isLoading } = useQuery({
        queryKey: ['terms', academicYearId, currentOnly],
        queryFn: async () => {
            const params = new URLSearchParams();
            if (academicYearId) params.append('academic_year_id', academicYearId);
            if (currentOnly) params.append('is_current', 'true');
            const response = await backendApi.get(`/terms?${params.toString()}`);
            return response.data || [];
        },
    });

    return (
        <Select value={value} onValueChange={onValueChange} disabled={disabled || isLoading}>
            <SelectTrigger>
                <SelectValue placeholder={isLoading ? "Loading..." : placeholder} />
            </SelectTrigger>
            <SelectContent>
                {terms?.map((term) => (
                    <SelectItem key={term.id} value={term.id}>
                        {term.name} {term.is_current && '(Current)'}
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
}

// ============= GRADE LEVEL SELECTOR =============

interface GradeLevelSelectorProps {
    value?: string;
    onValueChange: (value: string) => void;
    placeholder?: string;
    educationType?: 'k12' | 'tertiary' | 'tvet';
    disabled?: boolean;
}

export function GradeLevelSelector({
    value,
    onValueChange,
    placeholder = "Select grade level",
    educationType,
    disabled = false
}: GradeLevelSelectorProps) {
    const { data: gradeLevels, isLoading } = useQuery({
        queryKey: ['grade-levels', educationType],
        queryFn: async () => {
            const params = new URLSearchParams();
            if (educationType) params.append('education_type', educationType);
            const response = await backendApi.get(`/grade-levels?${params.toString()}`);
            return response.data || [];
        },
    });

    return (
        <Select value={value} onValueChange={onValueChange} disabled={disabled || isLoading}>
            <SelectTrigger>
                <SelectValue placeholder={isLoading ? "Loading..." : placeholder} />
            </SelectTrigger>
            <SelectContent>
                {gradeLevels?.map((level) => (
                    <SelectItem key={level.id} value={level.id}>
                        {level.name}
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
}
