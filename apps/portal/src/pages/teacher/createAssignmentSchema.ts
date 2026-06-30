/**
 * Form validation schema for Create/Edit Assignment
 * Extracted from CreateAssignment page component
 */

import { z } from "zod";

export const assignmentSchema = z.object({
  title: z.string().min(1, "Title is required").max(200),
  description: z.string().optional(),
  instructions: z.string().optional(),
  assignment_type: z.enum([
    "homework",
    "classwork",
    "project",
    "essay",
    "presentation",
    "lab_report",
    "other",
  ]),
  course_id: z.string().min(1, "Course is required"),
  class_id: z.string().min(1, "Class is required"),
  term_id: z.string().min(1, "Term is required"),
  due_date: z.date({ required_error: "Due date is required" }),
  due_time: z.string().default("23:59"),
  close_date: z.date().optional(),
  total_points: z
    .number()
    .min(1)
    .max(1000, "Total points must not exceed 1000")
    .default(100),
  passing_points: z.number().min(0).optional(),
  weight: z.number().min(0).default(1),
  allow_late_submission: z.boolean().default(true),
  late_penalty_percent: z.number().min(0).max(100).default(0),
  max_late_days: z.number().min(0).default(7),
  allow_resubmission: z.boolean().default(false),
  max_resubmissions: z.number().min(1).default(1),
  require_file_upload: z.boolean().default(false),
  require_text_entry: z.boolean().default(false),
  max_files: z.number().min(1).default(5),
  max_file_size_mb: z.number().min(1).default(10),
});

export type AssignmentFormData = z.infer<typeof assignmentSchema>;
