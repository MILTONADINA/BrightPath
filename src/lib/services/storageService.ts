/**
 * Storage Service - Abstracts Supabase Storage operations
 * Part of the service layer pattern: Component → Hook → API → Service → Supabase
 */

import { supabase } from "@/integrations/supabase/client";

/**
 * Upload course material file to storage
 */
export async function uploadCourseMaterial(
  tenantId: string,
  file: File
): Promise<{ filePath: string; fileName: string }> {
  const fileExt = file.name.split(".").pop();
  const fileName = `${Date.now()}.${fileExt}`;
  const filePath = `${tenantId}/${fileName}`;

  const { error } = await supabase.storage
    .from("course-materials")
    .upload(filePath, file);

  if (error) throw error;
  
  return { filePath, fileName };
}

/**
 * Get public URL for a stored file
 */
export async function getPublicUrl(bucket: string, filePath: string): Promise<string> {
  const { data } = supabase.storage.from(bucket).getPublicUrl(filePath);
  return data.publicUrl;
}

/**
 * Delete a file from storage
 */
export async function deleteStorageFile(bucket: string, filePath: string): Promise<void> {
  const { error } = await supabase.storage.from(bucket).remove([filePath]);
  if (error) throw error;
}
