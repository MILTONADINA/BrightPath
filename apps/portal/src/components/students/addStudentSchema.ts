import * as z from 'zod';

export const addStudentFormSchema = z
  .object({
    full_name: z.string().min(2, 'Name must be at least 2 characters'),
    email: z.string().email('Invalid email address').optional().or(z.literal('')),
    phone: z.string().min(10, 'Phone must be at least 10 digits').optional().or(z.literal('')),
    date_of_birth: z.string().min(1, 'Date of birth is required'),
    gender: z.enum(['male', 'female', 'other']),
    admission_number: z.string().min(1, 'Admission number is required'),
    admission_date: z.string().min(1, 'Admission date is required'),
    guardian_name: z.string().min(2, 'Guardian name is required').optional().or(z.literal('')),
    guardian_phone: z.string().min(10, 'Guardian phone is required').optional().or(z.literal('')),
    guardian_email: z.string().email('Invalid guardian email').optional().or(z.literal('')),
    guardian_relationship: z
      .enum(
        [
          'Father',
          'Mother',
          'Guardian',
          'Uncle',
          'Aunt',
          'Grandfather',
          'Grandmother',
          'Sibling',
          'Other',
        ],
        {
          errorMap: () => ({ message: 'Please select a valid relationship' }),
        }
      )
      .optional(),
    medical_info: z.string().optional(),
    class_section_id: z.string().optional(),
    academic_year_id: z.string().optional(),
  })
  .superRefine((values, context) => {
    if (Boolean(values.class_section_id) === Boolean(values.academic_year_id)) return;
    const missing = values.class_section_id ? 'academic_year_id' : 'class_section_id';
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: [missing],
      message: 'Class section and academic year must be selected together',
    });
  });

export type AddStudentFormValues = z.infer<typeof addStudentFormSchema>;
