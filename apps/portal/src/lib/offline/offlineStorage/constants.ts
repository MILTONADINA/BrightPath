export const DB_NAME = "BrightPathOfflineDB";
export const DB_VERSION = 1;

// Store names for different data types
export const STORES = {
  STUDENTS: "students",
  GRADES: "grades",
  ATTENDANCE: "attendance",
  INVOICES: "invoices",
  COURSES: "courses",
  CLASSES: "classes",
  TEACHERS: "teachers",
  METADATA: "metadata",
} as const;

export type StoreName = typeof STORES[keyof typeof STORES];
