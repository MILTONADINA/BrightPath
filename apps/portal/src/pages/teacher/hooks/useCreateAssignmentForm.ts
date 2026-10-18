/**
 * Hook for Create/Edit Assignment form logic
 * Extracted from CreateAssignment page component
 */

import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { teacherPortalService } from "@/lib/api/teacher-portal";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery } from "@tanstack/react-query";
import {
  useCreateAssignment,
  useUpdateAssignment,
  useAssignment,
  useUploadAssignmentFile,
  useDeleteFile,
} from "@/hooks/useAssignments";
import { useDropzone } from "react-dropzone";
import { assignmentDropzoneAccept } from "@/lib/storage/uploadPolicy";

import type { AssignmentFormData as CreateAssignmentBody } from "@/lib/api/assignments";
import { assignmentSchema, type AssignmentFormData } from "../createAssignmentSchema";
import { useTenantConfig } from "@/hooks/useTenantConfig";
import {
  assignmentDueFormValues,
  assignmentDueInstant,
} from "../assignment-due-time";

export type { AssignmentFormData };

export function useCreateAssignmentForm() {
  const navigate = useNavigate();
  const { assignmentId } = useParams<{ assignmentId?: string }>();
  const { profile } = useAuth();
  const { locale, isLoading: tenantConfigLoading } = useTenantConfig();
  const isEditMode = !!assignmentId;

  const [uploadedFiles, setUploadedFiles] = useState<File[]>([]);

  // Load existing assignment for edit mode
  const { data: existingAssignment, isLoading: loadingAssignment } =
    useAssignment(assignmentId || "");

  // Load the teacher's class-subject pairings and group them into the
  // {id,name,code,classes:[{id,name}]} shape the form's course+class selects
  // expect. /academic/courses (the old source) returns neither name/code nor a
  // `classes` array, so both dropdowns were permanently blank → un-submittable.
  const { data: courses, isLoading: loadingCourses } = useQuery({
    queryKey: ["teacher-class-subjects", profile?.id],
    queryFn: async () => {
      if (!profile?.id) return [];
      const rows = await teacherPortalService.getTeacherClassSubjects(
        profile.id,
      );
      const byCourse = new Map<
        string,
        { id: string; name: string; code: string; classes: { id: string; name: string }[] }
      >();
      for (const r of rows) {
        let course = byCourse.get(r.courseId);
        if (!course) {
          course = { id: r.courseId, name: r.courseName, code: r.courseCode, classes: [] };
          byCourse.set(r.courseId, course);
        }
        if (!course.classes.some((cl) => cl.id === r.classId)) {
          course.classes.push({ id: r.classId, name: r.className });
        }
      }
      return Array.from(byCourse.values());
    },
    enabled: !!profile?.id,
  });

  // Load terms
  const { data: terms, isLoading: loadingTerms } = useQuery({
    queryKey: ["terms", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      return teacherPortalService.getTerms(profile.tenant_id);
    },
    enabled: !!profile?.tenant_id,
  });

  // Mutations
  const createAssignment = useCreateAssignment();
  const updateAssignment = useUpdateAssignment();
  const uploadFile = useUploadAssignmentFile();
  const deleteFile = useDeleteFile();

  // Form setup
  const form = useForm<AssignmentFormData>({
    resolver: zodResolver(assignmentSchema),
    defaultValues: {
      title: "",
      description: "",
      instructions: "",
      assignment_type: "homework",
      course_id: "",
      class_id: "",
      term_id: "",
      due_time: "23:59",
      total_points: 100,
      passing_points: 40,
      weight: 1,
      allow_late_submission: true,
      late_penalty_percent: 0,
      max_late_days: 7,
      allow_resubmission: false,
      max_resubmissions: 1,
      require_file_upload: false,
      require_text_entry: false,
      max_files: 5,
      max_file_size_mb: 10,
    },
  });

  // Load existing data in edit mode
  useEffect(() => {
    if (isEditMode && existingAssignment) {
      if (!existingAssignment.due_date) {
        form.setError("due_date", {
          message: "This assignment has no valid deadline and cannot be edited.",
        });
        return;
      }
      const assignmentTypeValue =
        "assignment_type" in existingAssignment
          ? existingAssignment.assignment_type
          : undefined;
      const assignmentType =
        assignmentSchema.shape.assignment_type.safeParse(
          assignmentTypeValue,
        );
      if (!assignmentType.success) {
        form.setError("assignment_type", {
          message: "This assignment has an unsupported assignment type.",
        });
        return;
      }
      const due = assignmentDueFormValues(
        existingAssignment.due_date,
        locale.timezone,
      );
      const termId =
        "term_id" in existingAssignment &&
        typeof existingAssignment.term_id === "string"
          ? existingAssignment.term_id
          : "";
      form.reset({
        title: existingAssignment.title,
        description: existingAssignment.description || "",
        instructions: existingAssignment.instructions || "",
        assignment_type: assignmentType.data,
        course_id: existingAssignment.course_id ?? "",
        class_id: existingAssignment.class_id ?? "",
        term_id: termId,
        due_date: due.dueDate,
        due_time: due.dueTime,
        total_points: existingAssignment.total_points ?? 100,
        passing_points: 40,
        weight: 1,
        allow_late_submission: existingAssignment.allow_late_submission ?? true,
        late_penalty_percent: existingAssignment.late_penalty_percent || 0,
        max_late_days: 7,
        allow_resubmission: false,
        max_resubmissions: 1,
        require_file_upload: false,
        require_text_entry: false,
        max_files: 5,
        max_file_size_mb: 10,
      });
    }
  }, [isEditMode, existingAssignment, form, locale.timezone]);

  // Set default term to current term
  useEffect(() => {
    if (terms && !form.getValues("term_id")) {
      const currentTerm = terms.find((t) => t.is_current);
      if (currentTerm) {
        form.setValue("term_id", currentTerm.id);
      }
    }
  }, [terms, form]);

  // Dropzone for file attachments
  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop: (acceptedFiles) => {
      setUploadedFiles((prev) => [...prev, ...acceptedFiles]);
    },
    // Exactly what the backend admits for `assignment` uploads (`image/*`
    // offered HEIC/BMP/TIFF, which the upload then refused).
    accept: assignmentDropzoneAccept(),
    maxSize: 10 * 1024 * 1024, // 10MB
  });

  const removeUploadedFile = (index: number) => {
    setUploadedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  // INV-STORAGE-006: the attachment row id is the only handle; the backend
  // decides what happens to the bytes.
  const handleDeleteExistingFile = async (attachmentId: string) => {
    try {
      await deleteFile.mutateAsync({ fileId: attachmentId, fileType: "assignment" });
    } catch {
      // useDeleteFile's onError shows the failure toast.
    }
  };

  const onSubmit = async (data: AssignmentFormData) => {
    try {
      // Build the body STRICTLY to the backend CreateAssignmentDto
      // (whitelist + forbidNonWhitelisted). Only DTO-recognized keys, with
      // class_section_id mapped from the form's class_id. The submission-policy
      // fields the teacher edits (allow_late_submission, late_penalty_percent)
      // map to real lms_assignments columns and are enforced at submit time.
      const assignmentData: CreateAssignmentBody = {
        title: data.title,
        description: data.description,
        instructions: data.instructions,
        assignment_type: data.assignment_type,
        course_id: data.course_id,
        class_section_id: data.class_id,
        term_id: data.term_id,
        due_date: assignmentDueInstant(
          data.due_date,
          data.due_time,
          locale.timezone,
        ),
        total_points: data.total_points,
        allow_late_submission: data.allow_late_submission,
        late_penalty_percent: data.allow_late_submission
          ? data.late_penalty_percent
          : 0,
      };

      let resultId: string;

      if (isEditMode && assignmentId) {
        await updateAssignment.mutateAsync({
          id: assignmentId,
          ...assignmentData,
        });
        resultId = assignmentId;
      } else {
        const result = await createAssignment.mutateAsync(assignmentData);
        resultId = result.id;
      }

      // Upload any new files
      if (uploadedFiles.length > 0) {
        for (const file of uploadedFiles) {
          await uploadFile.mutateAsync({
            assignmentId: resultId,
            file,
          });
        }
      }

      void navigate("/teacher/assignments"); // void: navigate does not reject
    } catch {
      // Error handled by mutation
    }
  };

  const selectedCourse = courses?.find((c) => c.id === form.watch("course_id"));
  const isLoading =
    tenantConfigLoading || loadingAssignment || loadingCourses || loadingTerms;

  return {
    form,
    isEditMode,
    isLoading,
    courses,
    terms,
    selectedCourse,
    existingAssignment,
    uploadedFiles,
    getRootProps,
    getInputProps,
    isDragActive,
    removeUploadedFile,
    handleDeleteExistingFile,
    onSubmit,
    createAssignment,
    updateAssignment,
    navigate,
  };
}
