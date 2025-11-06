import { useState } from "react";
import { supabase } from "@/integrations/supabase/client.ts";
import { toast } from "sonner";

export function useFileUpload() {
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  const uploadFile = async (
    file: File,
    bucket: string,
    path: string
  ): Promise<string | null> => {
    setIsUploading(true);
    setUploadProgress(0);

    try {
      const fileExt = file.name.split(".").pop();
      const fileName = `${path}/${Date.now()}.${fileExt}`;

      const { data, error } = await supabase.storage
        .from(bucket)
        .upload(fileName, file, {
          cacheControl: "3600",
          upsert: false,
        });

      if (error) throw error;

      // Get public URL
      const { data: urlData } = supabase.storage
        .from(bucket)
        .getPublicUrl(data.path);

      setUploadProgress(100);
      toast.success("File uploaded successfully");
      return urlData.publicUrl;
    } catch (error: unknown) {
      toast.error(`Upload failed: ${(error instanceof Error ? error.message : String(error))}`);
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
