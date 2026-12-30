import Box from "@mui/material/Box";
import type { Control } from 'react-hook-form';
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Textarea } from '@/components/ui/textarea';
import type { StudentFormValues } from './student-form-schema';

export function StudentFormNotesFields({ control }: { control: Control<StudentFormValues> }) {
    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600 }}>Additional Information</Box>

            <FormField
                control={control}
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
                control={control}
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
    );
}
