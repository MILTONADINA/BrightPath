import { z } from "zod";

export const staffSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(100, "Name must be less than 100 characters")
    .regex(/^[a-zA-Z\s'-]+$/, "Name can only contain letters, spaces, hyphens, and apostrophes"),
  
  email: z
    .string()
    .trim()
    .email("Invalid email address")
    .max(255, "Email must be less than 255 characters"),
  
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9\s-()]{8,20}$/, "Invalid phone number"),
  
  date_of_birth: z
    .date()
    .max(new Date(), "Date of birth cannot be in the future")
    .refine((date) => {
      const age = Math.floor((Date.now() - date.getTime()) / (365.25 * 24 * 60 * 60 * 1000));
      return age >= 18 && age <= 70;
    }, "Staff must be between 18 and 70 years old")
    .optional(),
  
  hire_date: z
    .date()
    .max(new Date(), "Hire date cannot be in the future"),
  
  department_id: z
    .string()
    .uuid("Invalid department selection"),
  
  employee_number: z
    .string()
    .trim()
    .min(3, "Employee number must be at least 3 characters")
    .max(50, "Employee number must be less than 50 characters")
    .regex(/^[A-Z0-9-/]+$/, "Employee number can only contain uppercase letters, numbers, hyphens, and slashes")
    .optional(),
  
  role: z
    .enum(["teacher", "admin", "principal", "hod", "finance_officer", "exam_officer"], {
      errorMap: () => ({ message: "Please select a valid role" }),
    })
    .optional(),
  
  specialization: z
    .string()
    .trim()
    .max(200, "Specialization must be less than 200 characters")
    .optional()
    .or(z.literal("")),
});

export type StaffFormData = z.infer<typeof staffSchema>;
