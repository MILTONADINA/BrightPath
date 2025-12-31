/**
 * Add/Edit Dormitory Dialog
 * For managing K-12 dormitories
 */

import { useState, useEffect } from 'react';
import BusinessIcon from "@mui/icons-material/Business";
import CircularProgress from "@mui/material/CircularProgress";
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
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

const dormitorySchema = z.object({
    name: z.string().min(2, 'Name must be at least 2 characters'),
    capacity: z.coerce.number().min(1, 'Capacity must be at least 1').optional(),
    gender: z.enum(['male', 'female', 'mixed']).optional(),
    description: z.string().optional(),
    warden_id: z.string().optional(),
    is_active: z.boolean(),
});

type DormitoryFormData = z.infer<typeof dormitorySchema>;

interface AddDormitoryDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    dormitory?: Dormitory | null;
}

export function AddDormitoryDialog({ open, onOpenChange, dormitory }: AddDormitoryDialogProps) {
    const isEditMode = !!dormitory;
    const createMutation = useCreateDormitory();
    const updateMutation = useUpdateDormitory();
    const { data: staff, error: staffError } = useStaff();
    
    // Log staff error but don't block dialog rendering
    if (staffError) {
        console.warn('Failed to load staff for warden selection:', staffError);
    }

    const {
        register,
        handleSubmit,
        setValue,
        watch,
        reset,
        formState: { errors },
    } = useForm<DormitoryFormData>({
        resolver: zodResolver(dormitorySchema),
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
                gender: dormitory.gender || undefined,
                description: dormitory.description || '',
                warden_id: dormitory.warden_id || '',
                is_active: dormitory.is_active,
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

    const onSubmit = async (data: DormitoryFormData) => {
        const payload = {
            ...data,
            warden_id: data.warden_id || undefined,
        };

        if (isEditMode && dormitory) {
            await updateMutation.mutateAsync({ id: dormitory.id, data: payload });
        } else {
            await createMutation.mutateAsync(payload);
        }
        onOpenChange(false);
    };

    const isSubmitting = createMutation.isPending || updateMutation.isPending;
    const gender = watch('gender');
    const isActive = watch('is_active');

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <BusinessIcon className="h-5 w-5" />
                        {isEditMode ? 'Edit Dormitory' : 'Add Dormitory'}
                    </DialogTitle>
                    <DialogDescription>
                        {isEditMode
                            ? 'Update dormitory details'
                            : 'Create a new dormitory for student accommodation'}
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                    <div className="grid gap-4">
                        {/* Name */}
                        <div className="space-y-2">
                            <Label htmlFor="name">Dormitory Name *</Label>
                            <Input
                                id="name"
                                placeholder="e.g., Eagle House, Girls Hostel A"
                                {...register('name')}
                            />
                            {errors.name && (
                                <p className="text-sm text-destructive">{errors.name.message}</p>
                            )}
                        </div>

                        {/* Capacity & Gender */}
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label htmlFor="capacity">Capacity</Label>
                                <Input
                                    id="capacity"
                                    type="number"
                                    min={1}
                                    placeholder="Total beds"
                                    {...register('capacity')}
                                />
                                {errors.capacity && (
                                    <p className="text-sm text-destructive">{errors.capacity.message}</p>
                                )}
                            </div>
                            <div className="space-y-2">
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
                            </div>
                        </div>

                        {/* Description */}
                        <div className="space-y-2">
                            <Label htmlFor="description">Description</Label>
                            <Textarea
                                id="description"
                                placeholder="Additional details about the dormitory..."
                                rows={2}
                                {...register('description')}
                            />
                        </div>

                        {/* Warden */}
                        <div className="space-y-2">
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
                                        const fullName = (member as unknown as { users?: { profiles?: { full_name?: string } } })?.users?.profiles?.full_name || 
                                                         member.staff_number || 
                                                         'Unknown';
                                        return (
                                            <SelectItem key={member.id} value={member.id}>
                                                {fullName}
                                            </SelectItem>
                                        );
                                    })}
                                </SelectContent>
                            </Select>
                        </div>

                        {/* Active Status */}
                        <div className="flex items-center justify-between">
                            <div className="space-y-0.5">
                                <Label htmlFor="is_active">Active</Label>
                                <p className="text-sm text-muted-foreground">
                                    Inactive dormitories won't accept new allocations
                                </p>
                            </div>
                            <Switch
                                id="is_active"
                                checked={isActive}
                                onCheckedChange={(checked) => setValue('is_active', checked)}
                            />
                        </div>
                    </div>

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
                            {isSubmitting && <CircularProgress className="mr-2 h-4 w-4 animate-spin" />}
                            {isEditMode ? 'Update' : 'Create'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

