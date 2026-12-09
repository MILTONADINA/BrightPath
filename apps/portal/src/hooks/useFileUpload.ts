import { useState } from "react";
import * as storageApi from "@/lib/api/storage";
import {
  uploadThroughReservation,
  type FileReservationTarget,
  type ReservedFile,
} from "@/lib/api/file-reservation";
import { toast } from "sonner";

/**
 * Feature 26 FR-012: uploads go through the server-issued reservation. The
 * hook returns a non-authorizing file reference; it never holds the signed
 * capability or a storage path in state.
 */

export function useFileUpload() {
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  const uploadFile = async (
    file: File,
    target: FileReservationTarget,
    options?: {
      maxSize?: number;
      allowedTypes?: string[];
    }
  ): Promise<ReservedFile | null> => {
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

      // Create abort controller for timeout
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 300000); // 5 minute timeout

      try {
        const result = await uploadThroughReservation(file, target, controller.signal);
        clearTimeout(timeoutId);

        setUploadProgress(100);
        toast.success("File uploaded successfully");
        return result;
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
      setUploadProgress(0);
    }
  };

  const deleteFile = async (bucket: string, path: string): Promise<boolean> => {
    try {
      await storageApi.deleteFile(bucket, path);
      toast.success("File deleted successfully");
      return true;
    } catch (error: unknown) {
      toast.error(`Delete failed: ${(error instanceof Error ? error.message : String(error))}`);
      return false;
    }
  };

  const downloadFile = async (reference: storageApi.StorageReference): Promise<Blob | null> => {
    try {
      const data = await storageApi.downloadFile(reference);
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
