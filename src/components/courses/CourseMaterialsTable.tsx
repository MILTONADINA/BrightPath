import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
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
import { Download, Eye, Trash2, FileText, File } from "lucide-react";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";

interface CourseMaterialsTableProps {
  searchQuery: string;
}

export function CourseMaterialsTable({
  searchQuery,
}: CourseMaterialsTableProps) {
  const { data: materials, isLoading } = useQuery({
    queryKey: ["course-materials", searchQuery],
    queryFn: async () => {
      let query = supabase
        .from("course_materials")
        .select(
          `
          *,
          course:courses(name, code),
          class_section:class_sections(name),
          uploader:profiles!created_by(full_name)
        `
        )
        .order("created_at", { ascending: false });

      if (searchQuery && searchQuery.trim()) {
        // Sanitize search query to prevent SQL injection
        const { sanitizeSearchQuery } = await import(
          "@/lib/input-sanitization"
        );
        const sanitizedQuery = sanitizeSearchQuery(searchQuery.trim());
        query = query.or(`title.ilike.%${sanitizedQuery}%`);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
  });

  const getFileIcon = (mimeType: string | null) => {
    if (mimeType?.includes("pdf") || mimeType?.includes("application/pdf"))
      return <FileText className="h-4 w-4" />;
    return <File className="h-4 w-4" />;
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
    <div className="rounded-md border">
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
                  <span className="text-sm">{material.course?.name}</span>
                  <span className="text-xs text-muted-foreground">
                    {material.course?.code}
                  </span>
                </div>
              </TableCell>
              <TableCell>
                <Badge variant="outline">{material.material_type}</Badge>
              </TableCell>
              <TableCell>
                <div className="flex items-center gap-2">
                  {getFileIcon(material.mime_type)}
                  <span className="text-sm">
                    {material.storage_path?.split("/").pop() || material.title}
                  </span>
                </div>
              </TableCell>
              <TableCell className="text-sm text-muted-foreground">
                {formatFileSize(material.file_size)}
              </TableCell>
              <TableCell className="text-sm">
                {material.uploader?.full_name}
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
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`Download ${material.title}`}
                  >
                    <Download className="h-4 w-4" aria-hidden="true" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`Delete ${material.title}`}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
