import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

export interface CourseMaterial {
  id: string;
  tenant_id: string;
  course_id: string | null;
  class_section_id: string | null;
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

      const { data, error } = await supabase
        .from("course_materials")
        .select(`
          *,
          courses(name, code),
          class_sections(name),
          profiles!course_materials_uploaded_by_fkey(full_name)
        `)
        .eq("tenant_id", profile.tenant_id)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data || [];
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

      // Generate unique file path
      const fileExt = file.name.split(".").pop();
      const fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;
      const filePath = `${profile.tenant_id}/${fileName}`;

      // Create abort controller for timeout
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 600000); // 10 minute timeout for large files

      try {
        // Upload file to storage
        const { error: uploadError } = await supabase.storage
          .from("course_materials")
          .upload(filePath, file, {
            cacheControl: "3600",
            upsert: false,
          });

        clearTimeout(timeoutId);

        if (uploadError) throw uploadError;

      // Create metadata record
      const { data, error: insertError } = await supabase
        .from("course_materials")
        .insert({
          ...metadata,
          tenant_id: profile.tenant_id,
          uploaded_by: profile.id,
          file_name: file.name,
          file_path: filePath,
          file_size: file.size,
          file_type: file.type,
        })
        .select()
        .single();

        if (insertError) {
          // Clean up uploaded file if metadata insert fails
          await supabase.storage.from("course-materials").remove([filePath]).catch(() => {
            // Ignore cleanup errors
          });
          throw insertError;
        }

        return data;
      } catch (uploadError: unknown) {
        clearTimeout(timeoutId);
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
      const { error } = await supabase
        .from("course_materials")
        .update({
          is_published: isPublished,
          published_at: isPublished ? new Date().toISOString() : null,
        })
        .eq("id", id);

      if (error) throw error;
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
      // Delete from storage
      const { error: storageError } = await supabase.storage
        .from("course-materials")
        .remove([filePath]);

      if (storageError) throw storageError;

      // Delete metadata
      const { error: dbError } = await supabase
        .from("course_materials")
        .delete()
        .eq("id", id);

      if (dbError) throw dbError;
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
      // Get signed URL for download
      const { data, error } = await supabase.storage
        .from("course-materials")
        .createSignedUrl(filePath, 60); // 60 seconds expiry

      if (error) throw error;

      // Increment download count
      const { data: material } = await supabase
        .from("course_materials")
        .select("download_count")
        .eq("id", id)
        .single();

      if (material) {
        await supabase
          .from("course_materials")
          .update({ download_count: (material.download_count || 0) + 1 })
          .eq("id", id);
      }

      // Trigger download
      const link = document.createElement("a");
      link.href = data.signedUrl;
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
