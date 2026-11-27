/**
 * Add/Edit Dormitory Dialog
 * For managing K-12 dormitories
 */

import { useEffect } from 'react';
import BusinessIcon from "@mui/icons-material/Business";
import CircularProgress from "@mui/material/CircularProgress";
import { useForm } from 'react-hook-form';
import { zodFormResolver } from '@/lib/forms/zodFormResolver';
import { z } from 'zod';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { useCreateDormitory, useUpdateDormitory, Dormitory } from '@/hooks/useBoarding';
import { useStaff } from '@/hooks/queries/useStaff';
import { Box } from "@mui/material";
import { prodConsole } from "@/lib/production-logger";

const dormitorySchema = z.object({
    name: z.string().min(2, 'Name must be at least 2 characters'),
    capacity: z.coerce
        .number({ error: 'Capacity is required' })
        .int('Capacity must be a whole number')
        .min(1, 'Capacity must be at least 1'),
    gender: z.enum(['male', 'female', 'mixed']).optional(),
    description: z.string().optional(),
    warden_id: z.string().optional(),
    is_active: z.boolean(),
});

type DormitoryFormData = z.infer<typeof dormitorySchema>;
// The row carries the real column, `gender_restriction`, as a plain string
// (the write side renames `gender` -> `gender_restriction`); narrow it here.
const genderFromApi = dormitorySchema.shape.gender.catch(undefined);

interface AddDormitoryDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    // `description` is a real `dormitories` column (see CreateDormitoryDto) that
    // the shared Dormitory type does not declare yet.
    dormitory?: (Dormitory & { description?: string }) | null;
}

export function AddDormitoryDialog({ open, onOpenChange, dormitory }: AddDormitoryDialogProps) {
    const isEditMode = !!dormitory;
    const createMutation = useCreateDormitory();
    const updateMutation = useUpdateDormitory();
    const { data: staff, error: staffError } = useStaff();

    // Log staff error but don't block dialog rendering
    if (staffError) {
        prodConsole.warn('Failed to load staff for warden selection:', staffError);
    }

    const {
        register,
        handleSubmit,
        setValue,
        watch,
        reset,
        formState: { errors },
    } = useForm<DormitoryFormData>({
        resolver: zodFormResolver(dormitorySchema),
        defaultValues: {
            name: '',
            capacity: undefined,
            gender: undefined,
            description: '',
            warden_id: '',
            is_active: true,
        },
    });

    // Populate form when editing
    useEffect(() => {
        if (dormitory && open) {
            reset({
                name: dormitory.name,
                capacity: dormitory.capacity || undefined,
                gender: genderFromApi.parse(dormitory.gender_restriction),
                description: dormitory.description || '',
                warden_id: dormitory.warden_id || '',
                is_active: dormitory.is_active ?? true,
            });
        } else if (!open) {
            reset({
                name: '',
                capacity: undefined,
                gender: undefined,
                description: '',
                warden_id: '',
                is_active: true,
            });
        }
    }, [dormitory, open, reset]);

    const onSubmit = (data: DormitoryFormData) => {
        const payload = {
            ...data,
            warden_id: data.warden_id || undefined,
        };

        // The dormitory mutations' onError handlers show the failure toast.
        const onSuccess = () => { onOpenChange(false); };
        if (isEditMode && dormitory) {
            updateMutation.mutate({ id: dormitory.id, data: payload }, { onSuccess });
        } else {
            createMutation.mutate(payload, { onSuccess });
        }
    };

    const isSubmitting = createMutation.isPending || updateMutation.isPending;
    const gender = watch('gender');
    const isActive = watch('is_active');

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent maxWidth="sm">
                <DialogHeader>
                    <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <BusinessIcon sx={{ height: 20, width: 20 }} />
                        {isEditMode ? 'Edit Dormitory' : 'Add Dormitory'}
                    </DialogTitle>
                    <DialogDescription>
                        {isEditMode
                            ? 'Update dormitory details'
                            : 'Create a new dormitory for student accommodation'}
                    </DialogDescription>
                </DialogHeader>

                <Box component="form" onSubmit={(e) => { void handleSubmit(onSubmit)(e); }} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <Box sx={{ display: 'grid', gap: 2 }}>
                        {/* Name */}
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                            <Label htmlFor="name">Dormitory Name *</Label>
                            <Input
                                id="name"
                                placeholder="e.g., Eagle House, Girls Hostel A"
                                {...register('name')}
                            />
                            {errors.name && (
                                <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.name.message}</Box>
                            )}
                        </Box>

                        {/* Capacity & Gender */}
                        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                                <Label htmlFor="capacity">Capacity *</Label>
                                <Input
                                    id="capacity"
                                    type="number"
                                    min={1}
                                    required
                                    placeholder="Total beds"
                                    {...register('capacity')}
                                />
                                {errors.capacity && (
                                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.capacity.message}</Box>
                                )}
                            </Box>
                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                                <Label htmlFor="gender">Gender</Label>
                                <Select
                                    value={gender || ''}
                                    onValueChange={(value) => setValue('gender', value as DormitoryFormData['gender'])}
                                >
                                    <SelectTrigger>
                                        <SelectValue placeholder="Select" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="male">Boys</SelectItem>
                                        <SelectItem value="female">Girls</SelectItem>
                                        <SelectItem value="mixed">Mixed</SelectItem>
                                    </SelectContent>
                                </Select>
                            </Box>
                        </Box>

                        {/* Description */}
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                            <Label htmlFor="description">Description</Label>
                            <Textarea
                                id="description"
                                placeholder="Additional details about the dormitory..."
                                rows={2}
                                {...register('description')}
                            />
                        </Box>

                        {/* Warden */}
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                            <Label htmlFor="warden_id">Warden/Supervisor</Label>
                            <Select
                                value={watch('warden_id') || undefined}
                                onValueChange={(value) => setValue('warden_id', value === 'none' ? undefined : value)}
                            >
                                <SelectTrigger>
                                    <SelectValue placeholder="Select staff member" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="none">No warden assigned</SelectItem>
                                    {staff?.map((member) => {
                                        const fullName = member.profiles?.full_name?.trim()
                                            || [member.users?.first_name, member.users?.last_name].filter(Boolean).join(' ')
                                            || member.staff_number
                                            || 'Unknown';
                                        return (
                                            <SelectItem key={member.id} value={member.id}>
                                                {fullName}
                                            </SelectItem>
                                        );
                                    })}
                                </SelectContent>
                            </Select>
                        </Box>

                        {/* Active Status */}
                        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                                <Label htmlFor="is_active">Active</Label>
                                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                                    Inactive dormitories won't accept new allocations
                                </Box>
                            </Box>
                            <Switch
                                id="is_active"
                                checked={isActive}
                                onCheckedChange={(checked) => setValue('is_active', checked)}
                            />
                        </Box>
                    </Box>

                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => onOpenChange(false)}
                            disabled={isSubmitting}
                        >
                            Cancel
                        </Button>
                        <Button type="submit" disabled={isSubmitting}>
                            {isSubmitting && <CircularProgress size={16} sx={{ mr: 1 }} />}
                            {isEditMode ? 'Update' : 'Create'}
                        </Button>
                    </DialogFooter>
                </Box>
            </DialogContent>
        </Dialog>
    );
}

