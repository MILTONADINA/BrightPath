import { z } from "zod";

export const attendanceSessionSchema = z.object({
  class_section_id: z
    .string()
    .uuid("Invalid class section selection"),
  
  course_id: z
    .string()
    .uuid("Invalid course selection")
    .optional(),
  
  date: z
    .date()
    .max(new Date(), "Attendance date cannot be in the future"),
  
  session_type: z
    .enum(["morning", "afternoon", "lesson", "exam"], {
      errorMap: () => ({ message: "Please select a valid session type" }),
    }),
});

export const attendanceRecordSchema = z.object({
  session_id: z
    .string()
    .uuid("Invalid session selection"),
  
  student_id: z
    .string()
    .uuid("Invalid student selection"),
  
  status: z
    .enum(["present", "absent", "late", "excused"], {
      errorMap: () => ({ message: "Please select a valid status" }),
    }),
  
  notes: z
    .string()
    .trim()
    .max(500, "Notes must be less than 500 characters")
    .optional()
    .or(z.literal("")),
});

export const bulkAttendanceSchema = z.object({
  session_id: z
    .string()
    .uuid("Invalid session selection"),
  
  records: z
    .array(
      z.object({
        student_id: z.string().uuid(),
        status: z.enum(["present", "absent", "late", "excused"]),
        notes: z.string().max(500).optional(),
      })
    )
    .min(1, "At least one attendance record is required")
    .max(500, "Cannot record attendance for more than 500 students at once"),
});

export type AttendanceSessionData = z.infer<typeof attendanceSessionSchema>;
export type AttendanceRecordData = z.infer<typeof attendanceRecordSchema>;
export type BulkAttendanceData = z.infer<typeof bulkAttendanceSchema>;
