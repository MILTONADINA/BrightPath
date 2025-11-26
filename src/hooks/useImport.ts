import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

export function useImport() {
  const [isImporting, setIsImporting] = useState(false);

  const parseCSV = (text: string): unknown[] => {
    const lines = text.split("\n").filter(line => line.trim());
    if (lines.length < 2) return [];

    const headers = lines[0].split(",").map(h => h.trim());
    const data = [];

    for (let i = 1; i < lines.length; i++) {
      const values = lines[i].split(",").map(v => v.trim());
      const row: unknown = {};
      headers.forEach((header, index) => {
        row[header] = values[index];
      });
      data.push(row);
    }

    return data;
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

      // Import students
      const results = await Promise.allSettled(
        students.map(async (student) => {
          // Get current user's tenant and school
          const { data: userData } = await supabase.auth.getUser();
          if (!userData.user) throw new Error("Not authenticated");

          const { data: profile } = await supabase
            .from("profiles")
            .select("tenant_id, school_id")
            .eq("id", userData.user.id)
            .maybeSingle();

          if (!profile) throw new Error("Profile not found");

          // Create profile first using RPC or service role
          // For now, we'll use the auth to create a user first
          const tempEmail = student.email || `${student.admission_number}@temp.edu`;

          const { data: authData, error: authError } = await supabase.auth.admin.createUser({
            email: tempEmail,
            password: Math.random().toString(36),
            email_confirm: true,
          });

          if (authError) throw authError;

          // Update the profile
          const { error: updateError } = await supabase
            .from("profiles")
            .update({
              full_name: student.full_name,
              phone: student.phone,
              date_of_birth: student.date_of_birth,
              gender: student.gender,
              address: student.address,
            })
            .eq("id", authData.user.id);

          if (updateError) throw updateError;

          // Create student record
          const { error: studentError } = await supabase
            .from("students")
            .insert({
              profile_id: authData.user.id,
              admission_number: student.admission_number,
              guardian_name: student.guardian_name,
              guardian_phone: student.guardian_phone,
              guardian_email: student.guardian_email,
              guardian_relationship: student.guardian_relationship,
              tenant_id: profile.tenant_id,
              school_id: profile.school_id,
            });

          if (studentError) throw studentError;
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

      const results = await Promise.allSettled(
        grades.map(async (grade) => {
          const { error } = await supabase
            .from("grades")
            .insert({
              assessment_id: grade.assessment_id,
              student_id: grade.student_id,
              score: parseFloat(grade.score),
              grade: grade.grade,
              remarks: grade.remarks,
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
