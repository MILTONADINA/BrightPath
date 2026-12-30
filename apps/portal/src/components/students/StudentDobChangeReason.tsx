import type { Control } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import {
    FormControl,
    FormDescription,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from '@/components/ui/form';
import { Textarea } from '@/components/ui/textarea';
import { DOB_CHANGE_REASON_FIELD, DOB_CHANGE_REASON_MAX, type StudentFormValues } from './student-form-schema';

interface Props {
    control: Control<StudentFormValues>;
}

/** Shown only while the date of birth differs from the loaded one. */
export function StudentDobChangeReason({ control }: Props) {
    const { t } = useTranslation('pages');
    return (
        <FormField
            control={control}
            name={DOB_CHANGE_REASON_FIELD}
            render={({ field }) => (
                <FormItem>
                    <FormLabel>{t('students.dob_reason.label')}</FormLabel>
                    <FormControl>
                        <Textarea
                            rows={2}
                            maxLength={DOB_CHANGE_REASON_MAX}
                            {...field}
                            value={field.value ?? ''}
                        />
                    </FormControl>
                    <FormDescription>{t('students.dob_reason.help')}</FormDescription>
                    <FormMessage />
                </FormItem>
            )}
        />
    );
}
