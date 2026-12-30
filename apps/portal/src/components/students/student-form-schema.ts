import * as z from 'zod';

/** Mirrors the backend UpdateStudentDto bound on date_of_birth_change_reason. */
export const DOB_CHANGE_REASON_MAX = 500;
export const DOB_CHANGE_REASON_FIELD = 'date_of_birth_change_reason';

const isoDate = (message: string) => z.string().regex(/^\d{4}-\d{2}-\d{2}$/, message);

/**
 * The reason is required only when a stored date of birth is being changed:
 * `loadedDateOfBirth` is the value the form was opened with (undefined when
 * creating, so no reason field exists).
 */
export function buildStudentFormSchema(loadedDateOfBirth?: string) {
    return z
        .object({
            organization_id: z.string().uuid('Invalid organization'),
            first_name: z.string().min(2, 'First name must be at least 2 characters'),
            middle_name: z.string().optional(),
            last_name: z.string().min(2, 'Last name must be at least 2 characters'),
            preferred_name: z.string().optional(),
            date_of_birth: isoDate('Invalid date format (YYYY-MM-DD)'),
            [DOB_CHANGE_REASON_FIELD]: z.string().max(DOB_CHANGE_REASON_MAX).optional(),
            gender: z.enum(['male', 'female', 'other']),
            nationality: z.string().length(2, 'Must be 2-letter country code').optional().or(z.literal('')),
            national_id: z.string().optional(),
            enrollment_date: isoDate('Invalid date format (YYYY-MM-DD)'),
            special_needs: z.string().optional(),
            notes: z.string().optional(),
        })
        .superRefine((values, ctx) => {
            if (!isDobChanged(loadedDateOfBirth, values.date_of_birth)) return;
            if (!values.date_of_birth_change_reason?.trim()) {
                ctx.addIssue({
                    code: 'custom',
                    path: [DOB_CHANGE_REASON_FIELD],
                    message: 'A reason is required when the date of birth changes',
                });
            }
        });
}

export type StudentFormValues = z.infer<ReturnType<typeof buildStudentFormSchema>>;

export function isDobChanged(loaded: string | undefined, current: string | undefined): boolean {
    return Boolean(loaded) && Boolean(current) && loaded !== current;
}

/** Send the reason only with a changed date; trim it; never send it otherwise. */
export function withDobChangeReason(
    values: StudentFormValues,
    loadedDateOfBirth: string | undefined,
): Omit<StudentFormValues, 'date_of_birth_change_reason'> & { date_of_birth_change_reason?: string } {
    const { date_of_birth_change_reason: reason, ...rest } = values;
    if (!isDobChanged(loadedDateOfBirth, values.date_of_birth)) return rest;
    return { ...rest, date_of_birth_change_reason: reason?.trim() ?? '' };
}

/**
 * True when the backend's typed refusal concerns the reason field: a missing
 * reason (VALIDATION.FIELD_REQUIRED from the date-of-birth guard) or a
 * DTO-validation failure listing date_of_birth_change_reason.
 */
export function isDobReasonRefusal(error: unknown): boolean {
    if (typeof error !== 'object' || error === null) return false;
    const response = (error as { response?: { data?: unknown } }).response;
    const envelope = (response?.data as { error?: { code?: unknown; fields?: unknown } } | undefined)?.error;
    if (!envelope || typeof envelope.code !== 'string') return false;
    const fields = Array.isArray(envelope.fields) ? envelope.fields : [];
    if (fields.length > 0) {
        return fields.some((f) => (f as { path?: unknown }).path === DOB_CHANGE_REASON_FIELD);
    }
    return envelope.code === 'VALIDATION.FIELD_REQUIRED' || envelope.code === 'VALIDATION.FIELD_INVALID';
}
