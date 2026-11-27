import { useEffect } from 'react';
import Box from "@mui/material/Box";
import { useForm } from 'react-hook-form';
import { zodFormResolver } from '@/lib/forms/zodFormResolver';
import * as z from 'zod';
import { Button } from '@/components/ui/button';
import {
    Form,
    FormControl,
    FormDescription,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { type CreateStudentInput, type UpdateStudentInput } from '@/lib/api/students';
import { useTenantConfig } from '@/hooks/useTenantConfig';
import { tenantToday } from '@/lib/date/tenant-day';

const studentFormSchema = z.object({
    organization_id: z.string().uuid('Invalid organization'),
    first_name: z.string().min(2, 'First name must be at least 2 characters'),
    middle_name: z.string().optional(),
    last_name: z.string().min(2, 'Last name must be at least 2 characters'),
    preferred_name: z.string().optional(),
    date_of_birth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date format (YYYY-MM-DD)'),
    gender: z.enum(['male', 'female', 'other']),
    nationality: z.string().length(2, 'Must be 2-letter country code').optional().or(z.literal('')),
    national_id: z.string().optional(),
    enrollment_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date format (YYYY-MM-DD)'),
    special_needs: z.string().optional(),
    notes: z.string().optional(),
});

type StudentFormValues = z.infer<typeof studentFormSchema>;

interface StudentFormProps {
    organizationId: string;
    defaultValues?: Partial<StudentFormValues>;
    onSubmit: (data: CreateStudentInput | UpdateStudentInput) => void;
    onCancel: () => void;
    isLoading?: boolean;
}

export function StudentForm({
    organizationId,
    defaultValues,
    onSubmit,
    onCancel,
    isLoading = false,
}: StudentFormProps) {
    const { locale, isLoading: isTenantConfigLoading } = useTenantConfig();
    const form = useForm<StudentFormValues>({
        resolver: zodFormResolver(studentFormSchema),
        defaultValues: {
            organization_id: organizationId,
            gender: 'male',
            enrollment_date: isTenantConfigLoading ? '' : tenantToday(locale.timezone),
            ...defaultValues,
        },
    });

    // @db.Date defaults wait for the tenant zone; UTC/device can select an
    // adjacent school day (INV-TIME-001).
    useEffect(() => { if (!isTenantConfigLoading && !form.getValues('enrollment_date'))
        form.setValue('enrollment_date', tenantToday(locale.timezone));
    }, [form, isTenantConfigLoading, locale.timezone]);

    return (
        <Form {...form}>
            <Box component="form" onSubmit={(e) => { void form.handleSubmit(onSubmit)(e); }} sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                {/* Personal Information */}
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600 }}>Personal Information</Box>

                    <Box sx={{ display: 'grid', gap: 2 ,  gridTemplateColumns: { md: 'repeat(3, 1fr)' } }}>
                        <FormField
                            control={form.control}
                            name="first_name"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>First Name *</FormLabel>
                                    <FormControl>
                                        <Input placeholder="John" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        <FormField
                            control={form.control}
                            name="middle_name"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Middle Name</FormLabel>
                                    <FormControl>
                                        <Input placeholder="Michael" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        <FormField
                            control={form.control}
                            name="last_name"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Last Name *</FormLabel>
                                    <FormControl>
                                        <Input placeholder="Doe" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                    </Box>

                    <Box sx={{ display: 'grid', gap: 2 ,  gridTemplateColumns: { md: 'repeat(2, 1fr)' } }}>
                        <FormField
                            control={form.control}
                            name="preferred_name"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Preferred Name</FormLabel>
                                    <FormControl>
                                        <Input placeholder="Johnny" {...field} />
                                    </FormControl>
                                    <FormDescription>
                                        How the student prefers to be called
                                    </FormDescription>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        <FormField
                            control={form.control}
                            name="gender"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Gender *</FormLabel>
                                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                                        <FormControl>
                                            <SelectTrigger>
                                                <SelectValue placeholder="Select gender" />
                                            </SelectTrigger>
                                        </FormControl>
                                        <SelectContent>
                                            <SelectItem value="male">Male</SelectItem>
                                            <SelectItem value="female">Female</SelectItem>
                                            <SelectItem value="other">Other</SelectItem>
                                        </SelectContent>
                                    </Select>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                    </Box>

                    <Box sx={{ display: 'grid', gap: 2 ,  gridTemplateColumns: { md: 'repeat(2, 1fr)' } }}>
                        <FormField
                            control={form.control}
                            name="date_of_birth"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Date of Birth *</FormLabel>
                                    <FormControl>
                                        <Input type="date" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        <FormField
                            control={form.control}
                            name="enrollment_date"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Enrollment Date *</FormLabel>
                                    <FormControl>
                                        <Input type="date" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                    </Box>

                    <Box sx={{ display: 'grid', gap: 2 ,  gridTemplateColumns: { md: 'repeat(2, 1fr)' } }}>
                        <FormField
                            control={form.control}
                            name="nationality"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Nationality</FormLabel>
                                    <FormControl>
                                        <Input
                                            placeholder="KE"
                                            maxLength={2}
                                            {...field}
                                            onChange={(e) => field.onChange(e.target.value.toUpperCase())}
                                        />
                                    </FormControl>
                                    <FormDescription>
                                        2-letter country code (e.g., KE, UG, TZ)
                                    </FormDescription>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        <FormField
                            control={form.control}
                            name="national_id"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>National ID / Birth Certificate</FormLabel>
                                    <FormControl>
                                        <Input placeholder="12345678" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                    </Box>
                </Box>

                {/* Additional Information */}
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600 }}>Additional Information</Box>

                    <FormField
                        control={form.control}
                        name="special_needs"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>Special Needs / Accommodations</FormLabel>
                                <FormControl>
                                    <Textarea
                                        placeholder="Any special needs, allergies, or accommodations required..."
                                        sx={{ resize: 'none' }}
                                        rows={3}
                                        {...field}
                                    />
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />

                    <FormField
                        control={form.control}
                        name="notes"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>Notes</FormLabel>
                                <FormControl>
                                    <Textarea
                                        placeholder="Additional notes about the student..."
                                        sx={{ resize: 'none' }}
                                        rows={3}
                                        {...field}
                                    />
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />
                </Box>

                {/* Actions */}
                <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 2 }}>
                    <Button
                        type="button"
                        variant="outline"
                        onClick={onCancel}
                        disabled={isLoading}
                    >
                        Cancel
                    </Button>
                    <Button type="submit" disabled={isLoading}>
                        {isLoading ? 'Saving...' : 'Save Student'}
                    </Button>
                </Box>
            </Box>
        </Form>
    );
}
