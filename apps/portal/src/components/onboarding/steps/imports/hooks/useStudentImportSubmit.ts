import { useState } from "react";
import {
  getStudentImportContext,
  checkDuplicateAdmissionNumber,
  getClassSectionByName,
  createStudentProfile,
  createStudentRecord,
  assignStudentToClass,
} from "@/lib/api/student-import";
import { Database } from "@/integrations/supabase/types";
import { useToast } from "@/hooks/useToast";
import { Analytics } from "@/lib/analytics";
import type { ParsedStudent, ValidationError } from "./useStudentImportParse";

export interface ImportResult {
  total: number;
  successful: number;
  failed: number;
  errors: ValidationError[];
}

export function useStudentImportSubmit(correlationId: string, onComplete: () => void) {
  const [isImporting, setIsImporting] = useState(false);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [progress, setProgress] = useState(0);
  const { toast } = useToast();

  const handleImport = async (
    parsedData: ParsedStudent[],
    validationErrors: ValidationError[]
  ) => {
    if (validationErrors.length > 0) {
      toast({
        title: "Cannot Import",
        description: "Please fix validation errors first",
        variant: "destructive",
      });
      return;
    }

    setIsImporting(true);
    setProgress(0);

    try {
      const { profile } = await getStudentImportContext();

      const result: ImportResult = {
        total: parsedData.length,
        successful: 0,
        failed: 0,
        errors: [],
      };

      for (let i = 0; i < parsedData.length; i++) {
        const student = parsedData[i];
        setProgress(((i + 1) / parsedData.length) * 100);

        try {
          const existing = await checkDuplicateAdmissionNumber(student.admission_number);

          if (existing) {
            result.errors.push({
              row: student.row,
              field: "admission_number",
              message: "Duplicate admission number",
              value: student.admission_number,
            });
            result.failed++;
            continue;
          }

          const profileInsert: Database["public"]["Tables"]["profiles"]["Insert"] = {
            id: crypto.randomUUID(),
            full_name: student.full_name,
            tenant_id: profile.tenant_id,
            school_id: profile.school_id,
            email: student.email || null,
            phone: student.phone || null,
            date_of_birth: student.date_of_birth || null,
            gender: student.gender || null,
          };

          const profileData = await createStudentProfile(profileInsert);
          if (!profileData) throw new Error("Failed to create profile");

          await createStudentRecord({
            profile_id: profileData.id,
            admission_number: student.admission_number,
            admission_date: student.admission_date || null,
            status: "active",
            guardian_name: student.guardian_name || null,
            guardian_phone: student.guardian_phone || null,
            guardian_email: student.guardian_email || null,
            guardian_relationship: student.guardian_relationship || null,
            medical_info: student.medical_info || null,
            tenant_id: profile.tenant_id,
            school_id: profile.school_id,
          });

          if (student.class_name && student.class_name.trim()) {
            const classSection = await getClassSectionByName(student.class_name, profile.tenant_id);
            if (classSection) {
              await assignStudentToClass(profileData.id, classSection.id);
            }
          }

          result.successful++;
        } catch (error: unknown) {
          result.errors.push({
            row: student.row,
            field: "import",
            message: error instanceof Error ? error.message : String(error),
          });
          result.failed++;
        }
      }

      setImportResult(result);

      await Analytics.trackImportCommitted(
        "students",
        result.successful,
        result.failed,
        correlationId
      );

      if (result.successful > 0) {
        toast({
          title: "Import Complete",
          description: `Successfully imported ${result.successful} students`,
        });
        onComplete();
      }
    } catch (error: unknown) {
      toast({
        title: "Import Failed",
        description: error instanceof Error ? error.message : String(error),
        variant: "destructive",
      });
    } finally {
      setIsImporting(false);
      setProgress(0);
    }
  };

  return {
    isImporting,
    progress,
    importResult,
    handleImport,
  };
}
