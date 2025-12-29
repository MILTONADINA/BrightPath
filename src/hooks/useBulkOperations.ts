import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export function useBulkEnrollStudents() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      studentIds,
      classId,
      academicYearId,
    }: {
      studentIds: string[];
      classSectionId: string;
      academicYearId: string;
    }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const { data: profile } = await supabase
        .from("profiles")
        .select("tenant_id")
        .eq("id", user.id)
        .single();

      if (!profile) throw new Error("Profile not found");

      const enrollments = studentIds.map((studentId) => ({
        student_id: studentId,
        class_section_id: classSectionId,
        academic_year_id: academicYearId,
        enrollment_date: new Date().toISOString().split("T")[0],
        status: "active",
        tenant_id: profile.tenant_id,
      }));

      const { data, error } = await supabase
        .from("student_enrollments")
        .insert(enrollments)
        .select();

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["enrollments"] });
      toast.success(`Successfully enrolled ${data.length} students`);
    },
    onError: (error: Error) => {
      toast.error(`Bulk enrollment failed: ${error.message}`);
    },
  });
}

export function useBulkGenerateInvoices() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      studentIds,
      termId,
      feeProfileIds,
      dueDate,
    }: {
      studentIds: string[];
      termId: string;
      feeProfileIds: string[];
      dueDate: string;
    }) => {
      // Get authenticated user's tenant and school
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const { data: profile } = await supabase
        .from("profiles")
        .select("tenant_id, school_id")
        .eq("id", user.id)
        .single();

      if (!profile?.tenant_id || !profile?.school_id) {
        throw new Error("Profile not found or incomplete");
      }

      // Fetch fee profiles
      const { data: feeProfiles, error: feeError } = await supabase
        .from("fee_profiles")
        .select(`
          id,
          tenant_id,
          school_id,
          name,
          description,
          amount,
          is_mandatory,
          term_id,
          class_section_id,
          created_at
        `)
        .in("id", feeProfileIds)
        .limit(100);

      if (feeError) throw feeError;

      const totalAmount = feeProfiles.reduce(
        (sum, profile) => sum + Number(profile.amount),
        0
      );

      // Generate invoices for each student
      const invoices = studentIds.map((studentId, index) => ({
        invoice_number: `INV-${Date.now()}-${index + 1}`,
        student_id: studentId,
        term_id: termId,
        total_amount: totalAmount,
        paid_amount: 0,
        status: "pending" as const,
        due_date: dueDate,
        tenant_id: profile.tenant_id,
        school_id: profile.school_id,
      }));

      const { data: invoicesData, error: invoiceError } = await supabase
        .from("invoices")
        .insert(invoices)
        .select();

      if (invoiceError) throw invoiceError;

      // Create invoice items for each invoice
      const invoiceItems = invoicesData.flatMap((invoice) =>
        feeProfiles.map((profile) => ({
          invoice_id: invoice.id,
          fee_profile_id: profile.id,
          description: profile.name,
          amount: profile.amount,
        }))
      );

      const { error: itemsError } = await supabase
        .from("invoice_items")
        .insert(invoiceItems);

      if (itemsError) throw itemsError;

      return invoicesData;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["invoices"] });
      toast.success(`Successfully generated ${data.length} invoices`);
    },
    onError: (error: Error) => {
      toast.error(`Bulk invoice generation failed: ${error.message}`);
    },
  });
}

export function useBulkUpdateGrades() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      grades,
    }: {
      grades: Array<{
        id?: string;
        assessment_id: string;
        student_id: string;
        score: number;
        grade?: string;
        remarks?: string;
      }>;
    }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const { data: profile } = await supabase
        .from("profiles")
        .select("tenant_id")
        .eq("id", user.id)
        .single();

      if (!profile) throw new Error("Profile not found");

      // Separate new grades from updates
      const newGrades = grades.filter((g) => !g.id);
      const existingGrades = grades.filter((g) => g.id);

      let insertedData = [];
      const updatedData = [];

      // Insert new grades
      if (newGrades.length > 0) {
        const { data, error } = await supabase
          .from("grades")
          .insert(
            newGrades.map((g) => ({
              ...g,
              submitted_by: user.id,
              submitted_at: new Date().toISOString(),
              tenant_id: profile.tenant_id,
            }))
          )
          .select();

        if (error) throw error;
        insertedData = data || [];
      }

      // Update existing grades
      for (const grade of existingGrades) {
        const { data, error } = await supabase
          .from("grades")
          .update({
            score: grade.score,
            grade: grade.grade,
            remarks: grade.remarks,
          })
          .eq("id", grade.id!)
          .select();

        if (error) throw error;
        if (data) updatedData.push(...data);
      }

      return { inserted: insertedData, updated: updatedData };
    },
    onSuccess: ({ inserted, updated }) => {
      queryClient.invalidateQueries({ queryKey: ["grades"] });
      const total = inserted.length + updated.length;
      toast.success(`Successfully saved ${total} grades`);
    },
    onError: (error: Error) => {
      toast.error(`Bulk grade update failed: ${error.message}`);
    },
  });
}

export function useBulkPromoteStudents() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      enrollmentIds,
      newClassSectionId,
      newAcademicYearId,
    }: {
      enrollmentIds: string[];
      newClassSectionId: string;
      newAcademicYearId: string;
    }) => {
      // Archive old enrollments
      const { error: archiveError } = await supabase
        .from("student_enrollments")
        .update({ status: "completed" })
        .in("id", enrollmentIds);

      if (archiveError) throw archiveError;

      // Get student IDs from old enrollments
      const { data: oldEnrollments, error: fetchError } = await supabase
        .from("student_enrollments")
        .select("student_id")
        .in("id", enrollmentIds);

      if (fetchError) throw fetchError;

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const { data: profile } = await supabase
        .from("profiles")
        .select("tenant_id")
        .eq("id", user.id)
        .single();

      if (!profile) throw new Error("Profile not found");

      // Create new enrollments
      const newEnrollments = oldEnrollments.map((e) => ({
        student_id: e.student_id,
        class_section_id: newClassSectionId,
        academic_year_id: newAcademicYearId,
        enrollment_date: new Date().toISOString().split("T")[0],
        status: "active",
        tenant_id: profile.tenant_id,
      }));

      const { data, error: insertError } = await supabase
        .from("student_enrollments")
        .insert(newEnrollments)
        .select();

      if (insertError) throw insertError;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["enrollments"] });
      toast.success(`Successfully promoted ${data.length} students`);
    },
    onError: (error: Error) => {
      toast.error(`Bulk promotion failed: ${error.message}`);
    },
  });
}
