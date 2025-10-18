import { z } from "zod";

export const gradeEntrySchema = z.object({
  student_id: z
    .string()
    .uuid("Invalid student selection"),
  
  assessment_id: z
    .string()
    .uuid("Invalid assessment selection"),
  
  score: z
    .number()
    .min(0, "Score cannot be negative")
    .max(100, "Score cannot exceed 100")
    .refine((val) => Number.isFinite(val), "Score must be a valid number"),
  
  remarks: z
    .string()
    .trim()
    .max(500, "Remarks must be less than 500 characters")
    .optional()
    .or(z.literal("")),
});

export const assessmentSchema = z.object({
  name: z
    .string()
    .trim()
    .min(3, "Assessment name must be at least 3 characters")
    .max(200, "Assessment name must be less than 200 characters"),
  
  course_id: z
    .string()
    .uuid("Invalid course selection"),
  
  class_section_id: z
    .string()
    .uuid("Invalid class section selection"),
  
  term_id: z
    .string()
    .uuid("Invalid term selection"),
  
  assessment_type: z
    .enum(["exam", "test", "assignment", "project", "quiz"], {
      errorMap: () => ({ message: "Please select a valid assessment type" }),
    }),
  
  date: z
    .date()
    .max(new Date(Date.now() + 365 * 24 * 60 * 60 * 1000), "Date cannot be more than 1 year in the future"),
  
  total_marks: z
    .number()
    .min(1, "Total marks must be at least 1")
    .max(1000, "Total marks cannot exceed 1000"),
  
  passing_marks: z
    .number()
    .min(0, "Passing marks cannot be negative")
    .max(1000, "Passing marks cannot exceed total marks"),
}).refine((data) => data.passing_marks <= data.total_marks, {
  message: "Passing marks cannot exceed total marks",
  path: ["passing_marks"],
});

export const workflowCommentSchema = z.object({
  comment: z
    .string()
    .trim()
    .min(5, "Comment must be at least 5 characters")
    .max(1000, "Comment must be less than 1000 characters"),
  
  action: z
    .enum(["submit", "hod_verify", "exam_verify", "release", "reject"], {
      errorMap: () => ({ message: "Invalid workflow action" }),
    }),
});

export type GradeEntryData = z.infer<typeof gradeEntrySchema>;
export type AssessmentFormData = z.infer<typeof assessmentSchema>;
export type WorkflowCommentData = z.infer<typeof workflowCommentSchema>;
