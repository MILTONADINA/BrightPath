import DownloadIcon from "@mui/icons-material/Download";
import DeleteIcon from "@mui/icons-material/Delete";
import VisibilityIcon from "@mui/icons-material/Visibility";
import VisibilityOffIcon from "@mui/icons-material/VisibilityOff";
import UploadFileIcon from "@mui/icons-material/UploadFile";
import { IconButton, Tooltip } from "@mui/material";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { format } from "date-fns";
import Box from "@mui/material/Box";
import type { CourseMaterialWithDetails } from "@/lib/api/lms";

const categoryColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = {
  notes: "secondary",
  assignment: "secondary",
  past_paper: "warning",
  reference: "success",
  other: "outline",
};

const categoryLabels: Record<string, string> = {
  notes: "Notes",
  assignment: "Assignment",
  past_paper: "Past Paper",
  reference: "Reference",
  other: "Other",
};

function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1048576).toFixed(1)} MB`;
}

interface MaterialsTableProps {
  materials: CourseMaterialWithDetails[] | undefined;
  onPublish: (id: string, currentState: boolean) => void;
  onDownload: (material: CourseMaterialWithDetails) => void;
  onDelete: (material: CourseMaterialWithDetails) => void;
  /** Absent when uploads are not part of this build (G4.5). */
  onUploadClick?: () => void;
}

export function MaterialsTable({
  materials,
  onPublish,
  onDownload,
  onDelete,
  onUploadClick,
}: MaterialsTableProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>All Materials</CardTitle>
        <CardDescription>Manage your course materials</CardDescription>
      </CardHeader>
      <CardContent>
        {materials && materials.length > 0 ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Title</TableHead>
                <TableHead>Category</TableHead>
                <TableHead sx={{ textAlign: 'center' }}>Size</TableHead>
                <TableHead sx={{ textAlign: 'center' }}>Downloads</TableHead>
                <TableHead sx={{ textAlign: 'center' }}>Status</TableHead>
                <TableHead>Uploaded</TableHead>
                <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {materials.map((material) => {
                const category = material.category ?? material.material_type;
                return <TableRow key={material.id}>
                  <TableCell>
                    <div>
                      <Box component="p" sx={{ fontWeight: 500 }}>{material.title}</Box>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={categoryColors[category] ?? "outline"}>
                      {categoryLabels[category] ?? "Other"}
                    </Badge>
                  </TableCell>
                  <TableCell sx={{ textAlign: 'center' }}>
                    {formatFileSize(material.file_size_bytes || 0)}
                  </TableCell>
                  <TableCell sx={{ textAlign: 'center' }}>{0}</TableCell>
                  <TableCell sx={{ textAlign: 'center' }}>
                    <Badge variant={material.visibility === 'public' ? "default" : "secondary"}>
                      {material.visibility === 'public' ? "Published" : "Draft"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {format(new Date(material.created_at), "MMM d, yyyy")}
                  </TableCell>
                  <TableCell sx={{ textAlign: 'right' }}>
                    <Tooltip title={material.visibility === 'public' ? "Unpublish" : "Publish"}>
                      <IconButton
                        size="small"
                        onClick={() => onPublish(material.id, material.visibility === 'public')}
                        aria-label={material.visibility === 'public' ? "Unpublish material" : "Publish material"}
                      >
                        {material.visibility === 'public' ? (
                          <VisibilityOffIcon sx={{ height: 20, width: 20 }} />
                        ) : (
                          <VisibilityIcon sx={{ height: 20, width: 20 }} />
                        )}
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Download">
                      <IconButton
                        size="small"
                        onClick={() => onDownload(material)}
                        aria-label={`Download ${material.title}`}
                      >
                        <DownloadIcon sx={{ height: 20, width: 20 }} />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Delete">
                      <IconButton
                        size="small"
                        sx={{ color: 'error.main' }}
                        onClick={() => onDelete(material)}
                        aria-label={`Delete ${material.title}`}
                      >
                        <DeleteIcon sx={{ height: 20, width: 20 }} />
                      </IconButton>
                    </Tooltip>
                  </TableCell>
                </TableRow>;
              })}
            </TableBody>
          </Table>
        ) : (
          <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
            <UploadFileIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} />
            <p>No course materials yet</p>
            {onUploadClick && (
              <Button variant="outline" sx={{ mt: 2 }} onClick={onUploadClick}>
                Upload your first material
              </Button>
            )}
          </Box>
        )}
      </CardContent>
    </Card>
  );
}
