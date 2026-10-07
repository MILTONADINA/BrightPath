/**
 * Helpers and types for MaterialsList.
 * Extracted to keep the .tsx file as a component-only export
 * (required by react-refresh/only-export-components).
 */

import DescriptionIcon from "@mui/icons-material/Description";
import ImageIcon from "@mui/icons-material/Image";
import InsertDriveFileIcon from "@mui/icons-material/InsertDriveFile";
import VideocamIcon from "@mui/icons-material/Videocam";
import MusicNoteIcon from "@mui/icons-material/MusicNote";

export interface CourseMaterial {
  id: string;
  file_name: string;
  file_type: string;
  file_size: number;
  file_url?: string;
  storage_path?: string;
  file_path?: string;
  /** INV-STORAGE-006: a stored file exists (download it by material id). */
  has_file?: boolean;
  /** A hyperlink material — content, never uploaded evidence. */
  external_url?: string | null;
  description?: string;
  title?: string;
  created_at: string;
  course_id: string;
  courses?: {
    id: string;
    name: string;
    code: string;
  } | null;
}

export function getFileIcon(fileType: string) {
  if (fileType.includes("image")) return <ImageIcon sx={{ height: 20, width: 20, color: "#388e3c" }} />;
  if (fileType.includes("video")) return <VideocamIcon sx={{ height: 20, width: 20, color: "secondary.dark" }} />;
  if (fileType.includes("audio")) return <MusicNoteIcon sx={{ height: 20, width: 20, color: "#e91e63" }} />;
  if (fileType.includes("pdf")) return <DescriptionIcon sx={{ height: 20, width: 20, color: "error.main" }} />;
  if (fileType.includes("document") || fileType.includes("word"))
    return <DescriptionIcon sx={{ height: 20, width: 20, color: "primary.main" }} />;
  return <InsertDriveFileIcon sx={{ height: 20, width: 20, color: "text.secondary" }} />;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
