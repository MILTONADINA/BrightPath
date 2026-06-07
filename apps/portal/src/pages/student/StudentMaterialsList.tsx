import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import DescriptionIcon from "@mui/icons-material/Description";
import DownloadIcon from "@mui/icons-material/Download";
import FolderOpenIcon from "@mui/icons-material/FolderOpen";
import ImageIcon from "@mui/icons-material/Image";
import InsertDriveFileIcon from "@mui/icons-material/InsertDriveFile";
import VideocamIcon from "@mui/icons-material/Videocam";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { type CourseMaterial } from "@/lib/api/student-portal";
import { format } from "date-fns";
import Box from "@mui/material/Box";

function getFileIcon(fileType: string) {
  if (fileType.includes("image")) return <ImageIcon sx={{ fontSize: 20, color: "#388e3c" }} />;
  if (fileType.includes("video")) return <VideocamIcon sx={{ fontSize: 20, color: "secondary.dark" }} />;
  if (fileType.includes("audio")) return <ImageIcon sx={{ fontSize: 20, color: "#e91e63" }} />;
  if (fileType.includes("pdf")) return <DescriptionIcon sx={{ fontSize: 20, color: "error.main" }} />;
  if (fileType.includes("document") || fileType.includes("word"))
    return <DescriptionIcon sx={{ fontSize: 20, color: "primary.main" }} />;
  return <InsertDriveFileIcon sx={{ fontSize: 20, color: "text.secondary" }} />;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

interface StudentMaterialsListProps {
  materials: CourseMaterial[];
  searchQuery: string;
  courseFilter: string;
  onDownload: (material: CourseMaterial) => void;
}

export function StudentMaterialsList({ materials, searchQuery, courseFilter, onDownload }: StudentMaterialsListProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <FolderOpenIcon sx={{ fontSize: 20 }} />
          Course Materials
        </CardTitle>
        <CardDescription>
          Resources and assignment briefs (read-only)
        </CardDescription>
      </CardHeader>
      <CardContent>
        {materials && materials.length > 0 ? (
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
                    <Box component="h3" sx={{ fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{material.file_name}</Box>
                    {material.description && (
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {material.description}
                      </Box>
                    )}
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mt: 0.5, fontSize: '0.75rem', color: 'text.secondary' }}>
                      {material.course && (
                        <Badge variant="outline" sx={{ fontSize: '0.75rem' }}>
                          {material.course.code}
                        </Badge>
                      )}
                      <span>{formatFileSize(material.file_size)}</span>
                      <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                        <CalendarTodayIcon sx={{ fontSize: 12 }} />
                        {format(new Date(material.created_at), "MMM d, yyyy")}
                      </Box>
                    </Box>
                  </Box>
                </Box>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => onDownload(material)}
                >
                  <DownloadIcon sx={{ fontSize: 16, mr: 1.0 }} />
                  Download
                </Button>
              </Box>
            ))}
          </Box>
        ) : (
          <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
            <FolderOpenIcon sx={{ fontSize: 48, mx: "auto", mb: 2, opacity: 0.5, display: 'block' }} />
            <p>
              {searchQuery || courseFilter !== "all"
                ? "No materials match your search"
                : "No course materials available yet"}
            </p>
            <Box component="p" sx={{ fontSize: '0.875rem', mt: 1 }}>
              Teachers will upload materials as they become available
            </Box>
          </Box>
        )}
      </CardContent>
    </Card>
  );
}
