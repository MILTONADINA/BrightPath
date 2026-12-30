import { useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import Box from "@mui/material/Box";
import { useForm } from 'react-hook-form';
import { zodFormResolver } from '@/lib/forms/zodFormResolver';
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
import { type CreateStudentInput, type UpdateStudentInput } from '@/lib/api/students';
import { useTenantConfig } from '@/hooks/useTenantConfig';
import { tenantToday } from '@/lib/date/tenant-day';
import { StudentDobChangeReason } from './StudentDobChangeReason';
import { StudentFormNotesFields } from './StudentFormNotesFields';
import {
    DOB_CHANGE_REASON_FIELD,
    buildStudentFormSchema,
    isDobChanged,
    isDobReasonRefusal,
    withDobChangeReason,
    type StudentFormValues,
} from './student-form-schema';

interface StudentFormProps {
    organizationId: string;
    defaultValues?: Partial<StudentFormValues>;
    onSubmit: (data: CreateStudentInput | UpdateStudentInput) => void | Promise<void>;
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
    const { t } = useTranslation('pages');
    const loadedDateOfBirth = defaultValues?.date_of_birth;
    const schema = useMemo(() => buildStudentFormSchema(loadedDateOfBirth), [loadedDateOfBirth]);
    const form = useForm<StudentFormValues>({
        resolver: zodFormResolver(schema),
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

    const dobChanged = isDobChanged(loadedDateOfBirth, form.watch('date_of_birth'));

    const submit = form.handleSubmit(async (values) => {
        try {
            await onSubmit(withDobChangeReason(values, loadedDateOfBirth));
        } catch (error: unknown) {
            if (!isDobReasonRefusal(error)) throw error;
            form.setError(DOB_CHANGE_REASON_FIELD, { type: 'server', message: t('students.dob_reason.refused') });
        }
    });

    return (
        <Form {...form}>
            <Box component="form" onSubmit={(e) => { void submit(e); }} sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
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

                    {dobChanged && <StudentDobChangeReason control={form.control} />}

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

                <StudentFormNotesFields control={form.control} />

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
