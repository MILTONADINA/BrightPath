import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export function useFileUpload() {
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  const uploadFile = async (
    file: File,
    bucket: string,
    path: string,
    options?: {
      maxSize?: number;
      allowedTypes?: string[];
    }
  ): Promise<string | null> => {
    setIsUploading(true);
    setUploadProgress(0);

    try {
      // Validate file before upload
      const { validateFile } = await import("@/lib/input-sanitization");
      const validation = validateFile(file, {
        maxSize: options?.maxSize || 10 * 1024 * 1024, // 10MB default
        allowedTypes: options?.allowedTypes,
      });

      if (!validation.valid) {
        toast.error(validation.error || "File validation failed");
        return null;
      }

      // Check if offline
      if (!navigator.onLine) {
        toast.error("You're offline. Please check your connection and try again.");
        return null;
      }

      const fileExt = file.name.split(".").pop();
      const fileName = `${path}/${Date.now()}.${fileExt}`;

      // Create abort controller for timeout
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 300000); // 5 minute timeout

      try {
        const { data, error } = await supabase.storage
          .from(bucket)
          .upload(fileName, file, {
            cacheControl: "3600",
            upsert: false,
          });

        clearTimeout(timeoutId);

        if (error) throw error;

      // Get public URL
      const { data: urlData } = supabase.storage
        .from(bucket)
        .getPublicUrl(data.path);

        setUploadProgress(100);
        toast.success("File uploaded successfully");
        return urlData.publicUrl;
      } catch (uploadError: unknown) {
        clearTimeout(timeoutId);
        throw uploadError;
      }
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : String(error);

      // Handle specific error types
      if (error instanceof Error && error.name === "AbortError") {
        toast.error("Upload timed out. Please try again with a smaller file or check your connection.");
      } else if (errorMessage.includes("network") || errorMessage.includes("fetch") || !navigator.onLine) {
        toast.error("Network error. Please check your connection and try again.");
      } else if (errorMessage.includes("size") || errorMessage.includes("too large")) {
        toast.error("File is too large. Please use a smaller file.");
      } else {
        toast.error(`Upload failed: ${errorMessage}`);
      }

      return null;
    } finally {
      setIsUploading(false);
      // Reset progress immediately since we're not tracking it
      setUploadProgress(0);
    }
  };

  const deleteFile = async (bucket: string, path: string): Promise<boolean> => {
    try {
      const { error } = await supabase.storage.from(bucket).remove([path]);

      if (error) throw error;

      toast.success("File deleted successfully");
      return true;
    } catch (error: unknown) {
      toast.error(`Delete failed: ${(error instanceof Error ? error.message : String(error))}`);
      return false;
    }
  };

  const downloadFile = async (bucket: string, path: string): Promise<Blob | null> => {
    try {
      const { data, error } = await supabase.storage.from(bucket).download(path);

      if (error) throw error;

      return data;
    } catch (error: unknown) {
      toast.error(`Download failed: ${(error instanceof Error ? error.message : String(error))}`);
      return null;
    }
  };

  return {
    uploadFile,
    deleteFile,
    downloadFile,
    isUploading,
    uploadProgress,
  };
}
