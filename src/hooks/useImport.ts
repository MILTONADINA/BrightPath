import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import Papa from "papaparse";

export function useImport() {
  const [isImporting, setIsImporting] = useState(false);

  const parseCSV = (text: string): unknown[] => {
    // Use papaparse for proper CSV parsing (handles quoted fields, escapes, etc.)
    const parsed = Papa.parse(text, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (header: string) => header.trim(),
      transform: (value: string) => value.trim(),
    });

    if (parsed.errors.length > 0) {
      console.error("CSV parsing errors:", parsed.errors);
      toast.error(`CSV parsing errors: ${parsed.errors.map(e => e.message).join(", ")}`);
    }

    return parsed.data as unknown[];
  };

  const importStudents = async (file: File) => {
    setIsImporting(true);
    try {
      const text = await file.text();
      const students = parseCSV(text);

      if (!students.length) {
        throw new Error("No valid data found in file");
      }

      // Validate required fields
      const requiredFields = ["full_name", "admission_number", "date_of_birth"];
      const missingFields = requiredFields.filter(
        field => !Object.prototype.hasOwnProperty.call(students[0], field)
      );

      if (missingFields.length > 0) {
        throw new Error(`Missing required fields: ${missingFields.join(", ")}`);
      }

      // Type-safe student interface
      interface StudentRecord {
        email?: string;
        admission_number: string;
        full_name: string;
        phone?: string;
        date_of_birth?: string;
        gender?: string;
      }

      // Import students via Edge Function for secure user creation
      const typedStudents = students as StudentRecord[];
      const results = await Promise.allSettled(
        typedStudents.map(async (student) => {
          // Get current user's tenant and school
          const { data: userData } = await supabase.auth.getUser();
          if (!userData.user) throw new Error("Not authenticated");

          const { data: profile } = await supabase
            .from("profiles")
            .select("tenant_id, school_id")
            .eq("id", userData.user.id)
            .maybeSingle();

          if (!profile) throw new Error("Profile not found");

          // Call Edge Function to create user securely  
          const { data, error } = await supabase.functions.invoke("bulk-create-users", {
            body: {
              users: [{
                email: student.email || `${student.admission_number}@temp.edu`,
                username: student.admission_number,
                full_name: student.full_name,
                role: "student",
                phone: student.phone,
                admission_number: student.admission_number,
                date_of_birth: student.date_of_birth,
                gender: student.gender,
              }],
              send_invitation_email: true,
            },
          });

          if (error) throw error;
          if (data?.results?.errors?.length > 0) {
            throw new Error(data.results.errors[0].error);
          }

          return data;
        })
      );

      const successful = results.filter(r => r.status === "fulfilled").length;
      const failed = results.filter(r => r.status === "rejected").length;

      toast.success(`Imported ${successful} students successfully${failed > 0 ? ` (${failed} failed)` : ""}`);
    } catch (error: unknown) {
      toast.error(`Import failed: ${(error instanceof Error ? error.message : String(error))}`);
    } finally {
      setIsImporting(false);
    }
  };

  const importGrades = async (file: File) => {
    setIsImporting(true);
    try {
      const text = await file.text();
      const grades = parseCSV(text);

      if (!grades.length) {
        throw new Error("No valid data found in file");
      }

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const { data: profile } = await supabase
        .from("profiles")
        .select("tenant_id")
        .eq("id", user.id)
        .single();

      if (!profile) throw new Error("Profile not found");

      // Type-safe grade interface
      interface GradeRecord {
        assessment_id: string;
        student_id: string;
        score: string | number;
        grade: string;
        remarks?: string;
      }

      const typedGrades = grades as GradeRecord[];
      const results = await Promise.allSettled(
        typedGrades.map(async (grade) => {
          const { error } = await supabase
            .from("grades")
            .insert({
              assessment_id: grade.assessment_id,
              student_id: grade.student_id,
              score: parseFloat(grade.score.toString()),
              grade: grade.grade,
              remarks: grade.remarks || null,
              tenant_id: profile.tenant_id,
            });

          if (error) throw error;
        })
      );

      const successful = results.filter(r => r.status === "fulfilled").length;
      const failed = results.filter(r => r.status === "rejected").length;

      toast.success(`Imported ${successful} grades${failed > 0 ? ` (${failed} failed)` : ""}`);
    } catch (error: unknown) {
      toast.error(`Import failed: ${(error instanceof Error ? error.message : String(error))}`);
    } finally {
      setIsImporting(false);
    }
  };

  return {
    importStudents,
    importGrades,
    isImporting,
  };
}
