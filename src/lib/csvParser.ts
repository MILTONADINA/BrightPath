import { supabase } from "@/integrations/supabase/client";

export interface StudentCSVRow {
  full_name: string;
  email: string;
  phone: string;
  date_of_birth: string;
  gender: "male" | "female" | "other";
  admission_number: string;
  admission_date?: string;
  guardian_name: string;
  guardian_phone: string;
  guardian_email: string;
  guardian_relationship: string;
  medical_info?: string;
}

export interface StaffCSVRow {
  full_name: string;
  email: string;
  phone: string;
  role: string; // admin, principal, teacher, finance, exam_officer, hod
  department_name?: string;
  hire_date?: string;
}

export interface ImportResult {
  success: number;
  failed: number;
  errors: Array<{ row: number; error: string; data: any }>;
}

/**
 * Parse CSV file to JSON
 */
export async function parseCSV(file: File): Promise<any[]> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    
    reader.onload = (e) => {
      const text = e.target?.result as string;
      const lines = text.split('\n').filter(line => line.trim());
      
      if (lines.length < 2) {
        reject(new Error("CSV file must have header and at least one data row"));
        return;
      }
      
      const headers = lines[0].split(',').map(h => h.trim());
      const data = lines.slice(1).map((line, index) => {
        const values = line.split(',').map(v => v.trim());
        const row: any = { _rowNumber: index + 2 }; // +2 because of 0-index and header
        
        headers.forEach((header, i) => {
          row[header] = values[i] || '';
        });
        
        return row;
      });
      
      resolve(data);
    };
    
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsText(file);
  });
}

/**
 * Validate and import students in bulk
 */
export async function bulkImportStudents(
  data: any[],
  onProgress?: (progress: number, current: number, total: number) => void
): Promise<ImportResult> {
  const result: ImportResult = {
    success: 0,
    failed: 0,
    errors: []
  };

  for (let i = 0; i < data.length; i++) {
    const row = data[i];
    const rowNum = row._rowNumber || i + 2;

    try {
      // Validate required fields
      if (!row.full_name || !row.email || !row.admission_number) {
        throw new Error("Missing required fields: full_name, email, admission_number");
      }

      // Validate email format
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.email)) {
        throw new Error(`Invalid email format: ${row.email}`);
      }

      // Validate guardian email if provided
      if (row.guardian_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.guardian_email)) {
        throw new Error(`Invalid guardian email format: ${row.guardian_email}`);
      }

      // Call RPC function
      const { data: created, error } = await supabase.rpc('create_student_with_profile', {
        p_full_name: row.full_name,
        p_email: row.email,
        p_phone: row.phone || '',
        p_date_of_birth: row.date_of_birth || null,
        p_gender: row.gender || 'male',
        p_admission_number: row.admission_number,
        p_admission_date: row.admission_date || new Date().toISOString().split('T')[0],
        p_guardian_name: row.guardian_name || '',
        p_guardian_phone: row.guardian_phone || '',
        p_guardian_email: row.guardian_email || '',
        p_guardian_relationship: row.guardian_relationship || '',
        p_medical_info: row.medical_info || null,
      });

      if (error) throw error;

      result.success++;
    } catch (error: any) {
      result.failed++;
      result.errors.push({
        row: rowNum,
        error: error.message || "Unknown error",
        data: { name: row.full_name, admission: row.admission_number }
      });
    }

    // Report progress
    if (onProgress) {
      const progress = Math.round(((i + 1) / data.length) * 100);
      onProgress(progress, i + 1, data.length);
    }
  }

  return result;
}

/**
 * Validate and import staff in bulk
 */
export async function bulkImportStaff(
  data: any[],
  onProgress?: (progress: number, current: number, total: number) => void
): Promise<ImportResult> {
  const result: ImportResult = {
    success: 0,
    failed: 0,
    errors: []
  };

  // Valid roles
  const validRoles = ['admin', 'principal', 'teacher', 'finance', 'exam_officer', 'hod'];

  for (let i = 0; i < data.length; i++) {
    const row = data[i];
    const rowNum = row._rowNumber || i + 2;

    try {
      // Validate required fields
      if (!row.full_name || !row.email || !row.role) {
        throw new Error("Missing required fields: full_name, email, role");
      }

      // Validate email format
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.email)) {
        throw new Error(`Invalid email format: ${row.email}`);
      }

      // Validate role
      const normalizedRole = row.role.toLowerCase().trim();
      if (!validRoles.includes(normalizedRole)) {
        throw new Error(`Invalid role: ${row.role}. Must be one of: ${validRoles.join(', ')}`);
      }

      // Parse department names (can be comma-separated for multiple departments)
      const departmentNames = row.department_name 
        ? row.department_name.split(',').map((d: string) => d.trim()).filter(Boolean)
        : [];

      // Get department IDs
      const departmentIds: { id: string; is_primary: boolean }[] = [];
      
      for (let idx = 0; idx < departmentNames.length; idx++) {
        const deptName = departmentNames[idx];
        const { data: dept, error: deptError } = await supabase
          .from('departments')
          .select('id')
          .ilike('name', deptName)
          .single();
        
        if (deptError || !dept) {
          throw new Error(`Department not found: ${deptName}`);
        }
        
        departmentIds.push({
          id: dept.id,
          is_primary: idx === 0 // First department is primary
        });
      }

      // Create staff profile
      const { data: created, error } = await supabase.rpc('create_staff_with_profile', {
        p_full_name: row.full_name,
        p_email: row.email,
        p_phone: row.phone || '',
        p_department_id: departmentIds.length > 0 ? departmentIds[0].id : null,
        p_hire_date: row.hire_date || new Date().toISOString().split('T')[0],
      });

      if (error) throw error;

      if (!created || !created[0]) {
        throw new Error("Failed to create staff member");
      }

      const staffId = created[0].staff_id;
      const profileId = created[0].profile_id;

      // Get user's tenant and school
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const { data: profile } = await supabase
        .from('profiles')
        .select('tenant_id, school_id')
        .eq('id', user.id)
        .single();

      if (!profile) throw new Error("Profile not found");

      // Assign role to user
      const { error: roleError } = await supabase
        .from('user_roles')
        .insert({
          user_id: profileId,
          tenant_id: profile.tenant_id,
          school_id: profile.school_id,
          role: normalizedRole
        });

      if (roleError) throw roleError;

      // Assign additional departments if any
      if (departmentIds.length > 1) {
        const deptInserts = departmentIds.slice(1).map(dept => ({
          staff_id: staffId,
          department_id: dept.id,
          is_primary: dept.is_primary
        }));

        const { error: deptError } = await supabase
          .from('staff_departments')
          .insert(deptInserts);

        if (deptError) throw deptError;
      }

      result.success++;
    } catch (error: any) {
      result.failed++;
      result.errors.push({
        row: rowNum,
        error: error.message || "Unknown error",
        data: { name: row.full_name, email: row.email, role: row.role }
      });
    }

    // Report progress
    if (onProgress) {
      const progress = Math.round(((i + 1) / data.length) * 100);
      onProgress(progress, i + 1, data.length);
    }
  }

  return result;
}
