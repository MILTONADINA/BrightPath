import Box from "@mui/material/Box";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import DeleteIcon from "@mui/icons-material/Delete";
import DescriptionIcon from "@mui/icons-material/Description";
import DownloadIcon from "@mui/icons-material/Download";
import FolderOpenIcon from "@mui/icons-material/FolderOpen";
import ImageIcon from "@mui/icons-material/Image";
import InsertDriveFileIcon from "@mui/icons-material/InsertDriveFile";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import UploadIcon from "@mui/icons-material/Upload";
import VideocamIcon from "@mui/icons-material/Videocam";
import MusicNoteIcon from "@mui/icons-material/MusicNote";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";

export interface CourseMaterial {
  id: string;
  file_name: string;
  file_type: string;
  file_size: number;
  file_url?: string;
  storage_path?: string;
  file_path?: string;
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

interface MaterialsListCardProps {
  materials: CourseMaterial[];
  searchQuery: string;
  courseFilter: string;
  onDownload: (material: CourseMaterial) => void;
  onDelete: (material: CourseMaterial) => void;
  onOpenUpload: () => void;
}

export function MaterialsListCard({
  materials,
  searchQuery,
  courseFilter,
  onDownload,
  onDelete,
  onOpenUpload,
}: MaterialsListCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <FolderOpenIcon sx={{ height: 20, width: 20 }} />
          My Materials
        </CardTitle>
        <CardDescription>
          {materials.length} material{materials.length !== 1 ? "s" : ""} uploaded
        </CardDescription>
      </CardHeader>
      <CardContent>
        {materials.length > 0 ? (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            {materials.map((material) => (
              <Box
                key={material.id}
                sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: 2, '&:hover': { bgcolor: 'action.hover' }, transition: 'background-color 0.2s' }}
              >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flex: 1, minWidth: 0 }}>
                  <Box sx={{ p: 1, bgcolor: 'action.hover', borderRadius: 2 }}>
                    {getFileIcon(material.file_type)}
                  </Box>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Box component="h3" sx={{ fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{material.title || material.file_name}</Box>
                    {material.description && (
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {material.description}
                      </Box>
                    )}
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mt: 0.5, fontSize: '0.75rem', color: 'text.secondary' }}>
                      {material.courses && (
                        <Badge variant="outline" className="text-xs">
                          <MenuBookIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
                          {material.courses.code}
                        </Badge>
                      )}
                      <span>{formatFileSize(material.file_size)}</span>
                      <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                        <CalendarTodayIcon sx={{ height: 12, width: 12 }} />
                        {format(new Date(material.created_at), "MMM d, yyyy")}
                      </Box>
                    </Box>
                  </Box>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => onDownload(material)}
                  >
                    <DownloadIcon sx={{ height: 16, width: 16 }} />
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-destructive hover:text-destructive"
                    onClick={() => onDelete(material)}
                  >
                    <DeleteIcon sx={{ height: 16, width: 16 }} />
                  </Button>
                </Box>
              </Box>
            ))}
          </Box>
        ) : (
          <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
            <FolderOpenIcon sx={{ height: 48, width: 48, mx: "auto", mb: 2, opacity: 0.5 }} />
            <p>
              {searchQuery || courseFilter !== "all"
                ? "No materials match your search"
                : "No materials uploaded yet"}
            </p>
            <Button
              variant="outline"
              sx={{ mt: 2 }}
              onClick={onOpenUpload}
            >
              <UploadIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Upload Your First Material
            </Button>
          </Box>
        )}
      </CardContent>
    </Card>
  );
}
