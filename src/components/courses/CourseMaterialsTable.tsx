import { useQuery } from "@tanstack/react-query";
import DeleteIcon from "@mui/icons-material/Delete";
import DescriptionIcon from "@mui/icons-material/Description";
import DownloadIcon from "@mui/icons-material/Download";
import InsertDriveFileIcon from "@mui/icons-material/InsertDriveFile";
import VisibilityIcon from "@mui/icons-material/Visibility";
import { useAuth } from "@/contexts/AuthContext";
import { useCourseMaterials } from "@/hooks/useCourseMaterials";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";

interface CourseMaterialsTableProps {
  searchQuery: string;
}

export function CourseMaterialsTable({
  searchQuery,
}: CourseMaterialsTableProps) {
  const { data: allMaterials, isLoading } = useCourseMaterials();
  
  // Filter materials by search query on the client side since useCourseMaterials already handles tenant_id
  const materials = allMaterials?.filter((material) => {
    if (!searchQuery || !searchQuery.trim()) return true;
    const query = searchQuery.toLowerCase().trim();
    return material.title?.toLowerCase().includes(query) ||
           material.description?.toLowerCase().includes(query);
  }) || [];

  const getFileIcon = (mimeType: string | null) => {
    if (mimeType?.includes("pdf") || mimeType?.includes("application/pdf"))
      return <DescriptionIcon className="h-4 w-4" />;
    return <InsertDriveFileIcon className="h-4 w-4" />;
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
    return (bytes / (1024 * 1024)).toFixed(1) + " MB";
  };

  if (isLoading) {
    return <LoadingSpinner />;
  }

  if (!materials || materials.length === 0) {
    return (
      <div className="text-center py-12">
        <p className="text-muted-foreground">No materials found</p>
      </div>
    );
  }

  return (
    <div className="rounded-md border overflow-hidden">
      <div className="overflow-x-auto">
        <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Title</TableHead>
            <TableHead>Course</TableHead>
            <TableHead>Category</TableHead>
            <TableHead>File</TableHead>
            <TableHead>Size</TableHead>
            <TableHead>Uploaded By</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {materials.map((material) => (
            <TableRow key={material.id}>
              <TableCell className="font-medium">{material.title}</TableCell>
              <TableCell>
                <div className="flex flex-col">
                  <span className="text-sm">{(material.courses as { name: string } | null)?.name || '-'}</span>
                  <span className="text-xs text-muted-foreground">
                    {(material.courses as { code: string } | null)?.code || ''}
                  </span>
                </div>
              </TableCell>
              <TableCell>
                <Badge variant="outline">{material.category || 'other'}</Badge>
              </TableCell>
              <TableCell>
                <div className="flex items-center gap-2">
                  {getFileIcon(material.file_type)}
                  <span className="text-sm">
                    {material.file_name || material.title}
                  </span>
                </div>
              </TableCell>
              <TableCell className="text-sm text-muted-foreground">
                {formatFileSize(material.file_size)}
              </TableCell>
              <TableCell className="text-sm">
                {(material.profiles as { full_name: string } | null)?.full_name || '-'}
              </TableCell>
              <TableCell>
                {material.is_published ? (
                  <Badge>Published</Badge>
                ) : (
                  <Badge variant="secondary">Draft</Badge>
                )}
              </TableCell>
              <TableCell className="text-right">
                <div className="flex justify-end gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`View ${material.title}`}
                  >
                    <VisibilityIcon className="h-4 w-4" aria-hidden="true" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`Download ${material.title}`}
                  >
                    <DownloadIcon className="h-4 w-4" aria-hidden="true" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`Delete ${material.title}`}
                  >
                    <DeleteIcon className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          )          )}
        </TableBody>
      </Table>
      </div>
    </div>
  );
}
