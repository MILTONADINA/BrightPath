/**
 * Staff import submission — handles the actual API import with progress tracking.
 */
import { useState } from "react";
import { getStaffImportContext, checkDuplicateEmail, checkDuplicateEmployeeNumber, createImportProfile, assignClassTeacher, assignHOD } from "@/lib/api/staff-import";
import { backendApi } from "@/lib/backend-api";
import { useToast } from "@/hooks/useToast";
import { Analytics } from "@/lib/analytics";
import { prodConsole } from "@/lib/production-logger";
import type { ParsedStaff, ValidationError } from "./useStaffImportParse";

export interface ImportResult {
  total: number;
  successful: number;
  failed: number;
  errors: ValidationError[];
}

export function useStaffImportSubmit(correlationId: string, onComplete: () => void) {
  const [isImporting, setIsImporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const { toast } = useToast();

  const handleImport = async (parsedData: ParsedStaff[], validationErrors: ValidationError[]) => {
    if (validationErrors.length > 0) { toast({ title: "Cannot Import", description: "Please fix validation errors first", variant: "destructive" }); return; }

    setIsImporting(true); setProgress(0);
    try {
      const { profile } = await getStaffImportContext();
      const result: ImportResult = { total: parsedData.length, successful: 0, failed: 0, errors: [] };

      for (let i = 0; i < parsedData.length; i++) {
        const staff = parsedData[i];
        setProgress(((i + 1) / parsedData.length) * 100);

        try {
          const existingEmail = await checkDuplicateEmail(staff.email, profile.tenant_id);
          if (existingEmail) { result.errors.push({ row: staff.row, field: "email", message: "Duplicate email", value: staff.email }); result.failed++; continue; }

          const existingEmpNo = await checkDuplicateEmployeeNumber(staff.employee_number);
          if (existingEmpNo) { result.errors.push({ row: staff.row, field: "employee_number", message: "Duplicate employee number", value: staff.employee_number }); result.failed++; continue; }

          const profileInsert = { id: crypto.randomUUID(), full_name: staff.full_name, tenant_id: profile.tenant_id, school_id: profile.school_id, email: staff.email || undefined, phone: staff.phone || undefined, date_of_birth: staff.date_of_birth || undefined, gender: staff.gender || undefined };
          const profileData = await createImportProfile(profileInsert);
          if (!profileData) throw new Error("Failed to create profile");

          await backendApi.post('/staff', { profile_id: profileData.id, employee_number: staff.employee_number, department: staff.department || null, specialization: staff.specialization || null, qualification: staff.qualification || null, hire_date: staff.hire_date || null, tenant_id: profile.tenant_id, school_id: profile.school_id });

          if (staff.roles?.trim()) {
            for (const role of staff.roles.split(",").map(r => r.trim().toLowerCase()).filter(r => r.length > 0)) {
              try { await backendApi.post('/user-roles', { user_id: profileData.id, role, tenant_id: profile.tenant_id, school_id: profile.school_id }); }
              catch (roleError) { prodConsole.warn(`Failed to assign role "${role}" to ${staff.full_name}:`, roleError); }
            }
          }

          if (staff.class_teacher_for?.trim()) await assignClassTeacher(staff.class_teacher_for, profileData.id, profile.tenant_id);
          if (staff.hod_for?.trim()) await assignHOD(staff.hod_for, profileData.id, profile.tenant_id);

          result.successful++;
        } catch (error: unknown) { result.errors.push({ row: staff.row, field: "import", message: error instanceof Error ? error.message : String(error) }); result.failed++; }
      }

      setImportResult(result);
      await Analytics.trackImportCommitted("staff", result.successful, result.failed, correlationId);
      if (result.successful > 0) { toast({ title: "Import Complete", description: `Successfully imported ${result.successful} staff members` }); onComplete(); }
    } catch (error: unknown) { toast({ title: "Import Failed", description: error instanceof Error ? error.message : String(error), variant: "destructive" }); }
    finally { setIsImporting(false); setProgress(0); }
  };

  return { isImporting, progress, importResult, handleImport, setImportResult };
}
