
import DeleteIcon from "@mui/icons-material/Delete";
import DescriptionIcon from "@mui/icons-material/Description";
import DownloadIcon from "@mui/icons-material/Download";
import InsertDriveFileIcon from "@mui/icons-material/InsertDriveFile";
import VisibilityIcon from "@mui/icons-material/Visibility";

import {
  useCourseMaterials,
  useDeleteCourseMaterial,
  useDownloadCourseMaterial,
} from "@/hooks/useCourseMaterials";
import { downloadCourseMaterial } from "@/lib/api/lms";
import { toast } from "sonner";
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
import { Box } from "@mui/material";
import { ErrorState } from "@/components/shared/ErrorState";
import { LmsCapabilityGate } from "@/components/lms/LmsCapabilityGate";

interface CourseMaterialsTableProps {
  searchQuery: string;
}

/** FR-001 / US-66.1: offered only when the profile enables LMS materials. */
export function CourseMaterialsTable(props: CourseMaterialsTableProps) {
  return <LmsCapabilityGate capability="materials"><CourseMaterialsTableContent {...props} /></LmsCapabilityGate>;
}

function CourseMaterialsTableContent({
  searchQuery,
}: CourseMaterialsTableProps) {
  const { data: allMaterials, isLoading, error, refetch } = useCourseMaterials();
  const del = useDeleteCourseMaterial();
  const dl = useDownloadCourseMaterial();

  const handleView = async (id: string, filePath: string) => {
    try {
      const url = await downloadCourseMaterial(id, filePath || undefined);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (error) {
      toast.error(
        `Failed to open material: ${error instanceof Error ? error.message : "unknown error"}`,
      );
    }
  };

  // Filter materials by search query on the client side since useCourseMaterials already handles tenant_id
  const materials = allMaterials?.filter((material) => {
    if (!searchQuery || !searchQuery.trim()) return true;
    const query = searchQuery.toLowerCase().trim();
    return material.title?.toLowerCase().includes(query) ||
           material.description?.toLowerCase().includes(query);
  }) || [];

  const getFileIcon = (materialType: string | null) => {
    if (materialType === "document")
      return <DescriptionIcon sx={{ height: 16, width: 16 }} />;
    return <InsertDriveFileIcon sx={{ height: 16, width: 16 }} />;
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
    return (bytes / (1024 * 1024)).toFixed(1) + " MB";
  };

  if (isLoading) {
    return <LoadingSpinner />;
  }

  if (error) {
    return (
      <ErrorState
        error={error}
        title="Course materials unavailable"
        retry={() => void refetch()}
      />
    );
  }

  if (!materials || materials.length === 0) {
    return (
      <Box sx={{ textAlign: 'center', py: 6 }}>
        <Box component="p" sx={{ color: 'text.secondary' }}>No materials found</Box>
      </Box>
    );
  }

  return (
    <Box sx={{ borderRadius: 1, border: 1, borderColor: 'divider', overflow: 'hidden' }}>
      <Box sx={{ overflowX: 'auto' }}>
        <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Title</TableHead>
            <TableHead>Course</TableHead>
            <TableHead>Category</TableHead>
            <TableHead>File</TableHead>
            <TableHead>Size</TableHead>
            <TableHead>Status</TableHead>
            <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {materials.map((material) => (
            <TableRow key={material.id}>
              <TableCell sx={{ fontWeight: 500 }}>{material.title}</TableCell>
              <TableCell>
                <Box sx={{ display: 'flex', flexDirection: 'column' }}>
                  <Box component="span" sx={{ fontSize: '0.875rem' }}>{(material.courses as { name: string } | null)?.name || '-'}</Box>
                  <Box component="span" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                    {(material.courses as { code: string } | null)?.code || ''}
                  </Box>
                </Box>
              </TableCell>
              <TableCell>
                <Badge variant="outline">{material.category || 'other'}</Badge>
              </TableCell>
              <TableCell>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  {getFileIcon(material.material_type)}
                  <Box component="span" sx={{ fontSize: '0.875rem' }}>
                    {material.file_url?.split("/").pop() || material.title}
                  </Box>
                </Box>
              </TableCell>
              <TableCell sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                {material.file_size_bytes != null ? formatFileSize(material.file_size_bytes) : '-'}
              </TableCell>
              <TableCell>
                {material.visibility !== 'draft' ? (
                  <Badge>Published</Badge>
                ) : (
                  <Badge variant="secondary">Draft</Badge>
                )}
              </TableCell>
              <TableCell sx={{ textAlign: 'right' }}>
                <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`View ${material.title}`}
                    onClick={() => { void handleView(material.id, material.file_url ?? ''); }}
                  >
                    <VisibilityIcon sx={{ height: 16, width: 16 }} aria-hidden="true" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`Download ${material.title}`}
                    disabled={dl.isPending}
                    onClick={() =>
                      dl.mutate({
                        id: material.id,
                        filePath: material.file_url ?? '',
                        fileName: material.file_url?.split("/").pop() || material.title,
                      })
                    }
                  >
                    <DownloadIcon sx={{ height: 16, width: 16 }} aria-hidden="true" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`Delete ${material.title}`}
                    disabled={del.isPending}
                    onClick={() => {
                      if (window.confirm(`Delete "${material.title}"?`)) {
                        del.mutate({ id: material.id, filePath: material.file_url ?? '' });
                      }
                    }}
                  >
                    <DeleteIcon sx={{ height: 16, width: 16 }} aria-hidden="true" />
                  </Button>
                </Box>
              </TableCell>
            </TableRow>
          )          )}
        </TableBody>
      </Table>
      </Box>
    </Box>
  );
}
