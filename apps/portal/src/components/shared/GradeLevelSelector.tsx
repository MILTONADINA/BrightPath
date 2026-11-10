import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useQuery } from '@tanstack/react-query';
import { backendApi } from '@/lib/backend-api';

interface GradeLevelOption {
    id: string;
    name: string;
}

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
            const response = await backendApi.get<GradeLevelOption[]>(`/academic/grade-levels?${params.toString()}`);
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
