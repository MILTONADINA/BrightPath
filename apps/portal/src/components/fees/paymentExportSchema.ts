/**
 * Validation schema for payment export
 */
import { z } from "zod";

export const exportSchema = z.object({
  startDate: z.date().optional(),
  endDate: z.date().optional(),
  classId: z.string().optional(),
  status: z.string().optional(),
  method: z.string().optional(),
}).refine((data) => {
  if (data.startDate && data.endDate) {
    return data.startDate <= data.endDate;
  }
  return true;
}, {
  message: "Start date must be before or equal to end date",
  path: ["endDate"],
});
