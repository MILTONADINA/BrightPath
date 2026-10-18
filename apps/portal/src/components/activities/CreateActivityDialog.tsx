/**
 * Create/Edit Activity Dialog
 * For managing extra-curricular activities (clubs, sports, etc.)
 */

import { useEffect } from 'react';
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
import { useCreateActivity, useUpdateActivity, Activity } from '@/hooks/useActivities';
import { useStaff } from '@/hooks/queries/useStaff';
import { Box } from "@mui/material";

const activitySchema = z.object({
    activity_name: z.string().min(2, 'Activity name must be at least 2 characters'),
    activity_type: z.enum(['sports', 'club', 'academic', 'arts', 'community_service', 'other']),
    description: z.string().optional(),
    coordinator_id: z.string().optional(),
    meeting_schedule: z.string().optional(),
    location: z.string().optional(),
    max_participants: z.coerce.number().min(0).optional(),
    is_active: z.boolean(),
});

type ActivityFormData = z.infer<typeof activitySchema>;
// `activity_type` is a plain string on the wire — validate it into the form's closed union ('other' if unrecognised).
const activityTypeFromApi = activitySchema.shape.activity_type.catch('other');

interface CreateActivityDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    activity?: Activity | null; // For edit mode
}

const ACTIVITY_TYPES = [
    { value: 'sports', label: 'Sports' },
    { value: 'club', label: 'Club' },
    { value: 'academic', label: 'Academic' },
    { value: 'arts', label: 'Arts & Culture' },
    { value: 'community_service', label: 'Community Service' },
    { value: 'other', label: 'Other' },
] as const;

export function CreateActivityDialog({ open, onOpenChange, activity }: CreateActivityDialogProps) {
    const isEditMode = !!activity;
    const createMutation = useCreateActivity();
    const updateMutation = useUpdateActivity();
    const { data: staff } = useStaff();

    const {
        register,
        handleSubmit,
        setValue,
        watch,
        reset,
        formState: { errors },
    } = useForm<ActivityFormData>({
        resolver: zodResolver(activitySchema),
        defaultValues: {
            activity_name: '',
            activity_type: 'club',
            description: '',
            coordinator_id: '',
            meeting_schedule: '',
            location: '',
            max_participants: undefined,
            is_active: true,
        },
    });

    // Populate form when editing
    useEffect(() => {
        if (activity && open) {
            reset({
                activity_name: activity.activity_name,
                activity_type: activityTypeFromApi.parse(activity.activity_type),
                description: activity.description || '',
                coordinator_id: activity.coordinator_id || '',
                meeting_schedule: activity.meeting_schedule || '',
                location: activity.location || '',
                max_participants: activity.max_participants || undefined,
                // Activity carries a `status` enum, not an `is_active` boolean.
                is_active: activity.status === 'active',
            });
        } else if (!open) {
            reset({
                activity_name: '',
                activity_type: 'club',
                description: '',
                coordinator_id: '',
                meeting_schedule: '',
                location: '',
                max_participants: undefined,
                is_active: true,
            });
        }
    }, [activity, open, reset]);

    const onSubmit = async (data: ActivityFormData) => {
        const { is_active, max_participants, ...rest } = data;
        // The DTOs accept a `status` string, never `is_active`; UpdateActivityDto
        // whitelists `max_members` while CreateActivityDto whitelists
        // `max_participants`. Sending the wrong key 400'd via forbidNonWhitelisted.
        const base = {
            ...rest,
            coordinator_id: rest.coordinator_id || undefined,
            status: (is_active ? 'active' : 'inactive') as 'active' | 'inactive',
        };
        const max = max_participants || undefined;

        try {
            if (isEditMode && activity) {
                await updateMutation.mutateAsync({ id: activity.id, data: { ...base, max_members: max } });
            } else {
                await createMutation.mutateAsync({ ...base, max_participants: max });
            }
            onOpenChange(false);
        } catch {
            // Keep the dialog open; the mutation's onError already toasted the failure
        }
    };

    const isSubmitting = createMutation.isPending || updateMutation.isPending;
    const activityType = watch('activity_type');
    const isActive = watch('is_active');

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent maxWidth="sm">
                <Box sx={{ maxHeight: '90vh', overflowY: 'auto' }}>
                    <DialogHeader>
                        <DialogTitle>
                            {isEditMode ? 'Edit Activity' : 'Create Activity'}
                        </DialogTitle>
                        <DialogDescription>
                            {isEditMode
                                ? 'Update the details of this activity'
                                : 'Create a new extra-curricular activity for students'}
                        </DialogDescription>
                    </DialogHeader>

                    <Box component="form" onSubmit={(e) => { void handleSubmit(onSubmit)(e); }} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                        <Box sx={{ display: 'grid', gap: 2 }}>
                            {/* Activity Name */}
                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                                <Label htmlFor="activity_name">Activity Name *</Label>
                                <Input
                                    id="activity_name"
                                    placeholder="e.g., Chess Club, Football Team"
                                    {...register('activity_name')}
                                />
                                {errors.activity_name && (
                                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.activity_name.message}</Box>
                                )}
                            </Box>

                            {/* Activity Type */}
                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                                <Label htmlFor="activity_type">Activity Type *</Label>
                                <Select
                                    value={activityType}
                                    onValueChange={(value) => setValue('activity_type', value as ActivityFormData['activity_type'])}
                                >
                                    <SelectTrigger>
                                        <SelectValue placeholder="Select type" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {ACTIVITY_TYPES.map((type) => (
                                            <SelectItem key={type.value} value={type.value}>
                                                {type.label}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                {errors.activity_type && (
                                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.activity_type.message}</Box>
                                )}
                            </Box>

                            {/* Description */}
                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                                <Label htmlFor="description">Description</Label>
                                <Textarea
                                    id="description"
                                    placeholder="Describe the activity, its goals, and what students will learn..."
                                    rows={3}
                                    {...register('description')}
                                />
                            </Box>

                            {/* Coordinator */}
                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                                <Label htmlFor="coordinator_id">Coordinator</Label>
                                <Select
                                    value={watch('coordinator_id') || ''}
                                    onValueChange={(value) => setValue('coordinator_id', value)}
                                >
                                    <SelectTrigger>
                                        <SelectValue placeholder="Select staff member" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="">No coordinator assigned</SelectItem>
                                        {staff?.map((member) => (
                                            <SelectItem key={member.id} value={member.id}>
                                                {member.profiles?.full_name?.trim()
                                                    || [member.users?.first_name, member.users?.last_name].filter(Boolean).join(' ')
                                                    || member.staff_number}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </Box>

                            {/* Meeting Schedule & Location */}
                            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
                                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                                    <Label htmlFor="meeting_schedule">Meeting Schedule</Label>
                                    <Input
                                        id="meeting_schedule"
                                        placeholder="e.g., Tuesdays 3-4pm"
                                        {...register('meeting_schedule')}
                                    />
                                </Box>
                                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                                    <Label htmlFor="location">Location</Label>
                                    <Input
                                        id="location"
                                        placeholder="e.g., Room 101, Sports Field"
                                        {...register('location')}
                                    />
                                </Box>
                            </Box>

                            {/* Max Participants */}
                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                                <Label htmlFor="max_participants">Maximum Participants</Label>
                                <Input
                                    id="max_participants"
                                    type="number"
                                    min={0}
                                    placeholder="Leave empty for unlimited"
                                    {...register('max_participants')}
                                />
                            </Box>

                            {/* Active Status */}
                            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                                    <Label htmlFor="is_active">Active</Label>
                                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                                        Inactive activities won't accept new enrollments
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
                                {isEditMode ? 'Update Activity' : 'Create Activity'}
                            </Button>
                        </DialogFooter>
                    </Box>
                </Box>
            </DialogContent>
        </Dialog>
    );
}

