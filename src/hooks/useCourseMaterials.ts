import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as lmsApi from "@/lib/api/lms";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

// Re-export types from API
export type { CourseMaterialWithDetails } from "@/lib/api/lms";

export interface CourseMaterial {
  id: string;
  tenant_id: string;
  course_id: string | null;
  class_id: string | null;
  uploaded_by: string | null;
  title: string;
  description: string | null;
  file_name: string;
  file_path: string;
  file_size: number;
  file_type: string;
  category: "notes" | "assignment" | "past_paper" | "reference" | "other";
  term_id: string | null;
  is_published: boolean;
  published_at: string | null;
  download_count: number;
  created_at: string;
  updated_at: string;
}

export function useCourseMaterials() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["course_materials", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      return lmsApi.fetchCourseMaterialsWithDetails(profile.tenant_id);
    },
    enabled: !!profile?.tenant_id,
  });
}

export function useUploadCourseMaterial() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({
      file,
      metadata,
    }: {
      file: File;
      metadata: Omit<CourseMaterial, "id" | "tenant_id" | "file_name" | "file_path" | "file_size" | "file_type" | "created_at" | "updated_at" | "download_count">;
    }) => {
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("Please sign in to upload materials");
      }

      // Check authorization
      const { requirePermission } = await import("@/lib/authorization/checkPermissions");
      await requirePermission(profile.id, "create", "course_materials");

      // Validate file before upload
      const { validateFile } = await import("@/lib/input-sanitization");
      const validation = validateFile(file, {
        maxSize: 50 * 1024 * 1024, // 50MB for course materials
        allowedTypes: [
          'application/pdf',
          'application/msword',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          'application/vnd.ms-excel',
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'application/vnd.ms-powerpoint',
          'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          'text/plain',
          'image/jpeg',
          'image/png',
          'image/gif',
        ],
      });

      if (!validation.valid) {
        throw new Error(validation.error || "File validation failed");
      }

      // Check if offline
      if (!navigator.onLine) {
        throw new Error("You're offline. Please check your connection and try again.");
      }

      let filePath: string | null = null;
      try {
        // Upload file to storage
        filePath = await lmsApi.uploadCourseMaterialFile(profile.tenant_id, file);

        // Create metadata record
        const data = await lmsApi.createCourseMaterialRecord(
          profile.tenant_id,
          profile.id,
          file,
          filePath,
          {
            title: metadata.title,
            description: metadata.description,
            course_id: metadata.course_id,
            class_id: metadata.class_id,
            category: metadata.category,
            term_id: metadata.term_id,
            is_published: metadata.is_published,
            published_at: metadata.published_at,
          }
        );

        return data;
      } catch (uploadError: unknown) {
        // Clean up uploaded file if metadata insert fails
        if (filePath) {
          await lmsApi.removeCourseMaterialFile(filePath);
        }
        throw uploadError;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["course_materials"] });
      toast.success("Course material uploaded successfully");
    },
    onError: (error: Error) => {
      const errorMessage = error.message;

      // Provide user-friendly error messages
      if (errorMessage.includes("timeout") || errorMessage.includes("AbortError")) {
        toast.error("Upload timed out. Please try again with a smaller file or check your connection.");
      } else if (errorMessage.includes("network") || errorMessage.includes("fetch") || errorMessage.includes("offline")) {
        toast.error("Network error. Please check your connection and try again.");
      } else if (errorMessage.includes("size") || errorMessage.includes("too large")) {
        toast.error("File is too large. Maximum size is 50MB.");
      } else if (errorMessage.includes("type") || errorMessage.includes("not allowed")) {
        toast.error("File type not supported. Please use PDF, Word, Excel, PowerPoint, or image files.");
      } else {
        toast.error(`Upload failed: ${errorMessage}`);
      }
    },
  });
}

export function usePublishCourseMaterial() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, isPublished }: { id: string; isPublished: boolean }) => {
      return lmsApi.updateCourseMaterialPublishStatus(id, isPublished);
    },
    onSuccess: (_, { isPublished }) => {
      queryClient.invalidateQueries({ queryKey: ["course_materials"] });
      toast.success(isPublished ? "Material published" : "Material unpublished");
    },
    onError: (error: Error) => {
      toast.error(`Failed to update: ${error.message}`);
    },
  });
}

export function useDeleteCourseMaterial() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, filePath }: { id: string; filePath: string }) => {
      return lmsApi.deleteCourseMaterialWithStorage(id, filePath);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["course_materials"] });
      toast.success("Material deleted successfully");
    },
    onError: (error: Error) => {
      toast.error(`Delete failed: ${error.message}`);
    },
  });
}

export function useDownloadCourseMaterial() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, filePath, fileName }: { id: string; filePath: string; fileName: string }) => {
      const signedUrl = await lmsApi.downloadCourseMaterial(id, filePath);

      // Trigger download
      const link = document.createElement("a");
      link.href = signedUrl;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["course_materials"] });
    },
    onError: (error: Error) => {
      toast.error(`Download failed: ${error.message}`);
    },
  });
}
