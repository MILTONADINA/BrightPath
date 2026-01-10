/**
 * Document Manager
 * Upload and manage documents with access tracking
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import FolderIcon from "@mui/icons-material/Folder";
import DescriptionIcon from "@mui/icons-material/Description";
import CloudUploadIcon from "@mui/icons-material/CloudUpload";
import VisibilityIcon from "@mui/icons-material/Visibility";
import DeleteIcon from "@mui/icons-material/Delete";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useDocuments, useDocumentFolders, useDeleteDocument } from "@/hooks/queries/useDocumentsAlumni";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";

interface Document { id: string; name: string; file_type: string; file_size: number; folder_id?: string; created_at: string; download_count?: number; }
interface Folder { id: string; name: string; document_count?: number; }

export default function DocumentManager() {
  const { t } = useTranslation('pages');
  const [selectedFolder, setSelectedFolder] = useState<string | undefined>();
  
  const { data: documents, isLoading, error: documentsError } = useDocuments({ folder: selectedFolder });
  const { data: folders, error: foldersError } = useDocumentFolders();
  const deleteDocument = useDeleteDocument();

  if (isLoading) {
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
  }


  // Error state
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  const typedDocs = (documents || []) as unknown as Document[];
  const typedFolders = (folders || []) as unknown as Folder[];

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <PageHeader title="Document Manager" description="Upload and manage documents" />
        <Button><CloudUploadIcon className="h-4 w-4 mr-2" />Upload Document</Button>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Documents</CardTitle>
            <DescriptionIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedDocs.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Folders</CardTitle>
            <FolderIcon className="h-4 w-4 text-yellow-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedFolders.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Downloads</CardTitle>
            <VisibilityIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{typedDocs.reduce((sum, d) => sum + (d.download_count || 0), 0)}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Size</CardTitle>
            <DescriptionIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{formatFileSize(typedDocs.reduce((sum, d) => sum + (d.file_size || 0), 0))}</div></CardContent>
        </Card>
      </div>

      <div className="flex gap-2 flex-wrap">
        <Button variant={!selectedFolder ? "default" : "outline"} size="sm" onClick={() => setSelectedFolder(undefined)}>All</Button>
        {typedFolders.map(folder => (
          <Button key={folder.id} variant={selectedFolder === folder.id ? "default" : "outline"} size="sm" onClick={() => setSelectedFolder(folder.id)}>
            <FolderIcon className="h-4 w-4 mr-1" />{folder.name}
          </Button>
        ))}
      </div>

      <Card>
        <CardHeader><CardTitle>Documents</CardTitle><CardDescription>{typedDocs.length} documents</CardDescription></CardHeader>
        <CardContent>
          {typedDocs.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Type</TableHead><TableHead>Size</TableHead><TableHead>Uploaded</TableHead><TableHead className="text-center">Downloads</TableHead><TableHead className="text-right">Actions</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedDocs.map((doc) => (
                  <TableRow key={doc.id}>
                    <TableCell className="font-medium"><div className="flex items-center gap-2"><DescriptionIcon className="h-4 w-4 text-muted-foreground" />{doc.name}</div></TableCell>
                    <TableCell><Badge variant="outline">{doc.file_type}</Badge></TableCell>
                    <TableCell>{formatFileSize(doc.file_size)}</TableCell>
                    <TableCell>{format(new Date(doc.created_at), "MMM d, yyyy")}</TableCell>
                    <TableCell className="text-center">{doc.download_count || 0}</TableCell>
                    <TableCell className="text-right">
                      <IconButton 
                        size="small" 
                        onClick={() => deleteDocument.mutate(doc.id)}
                        aria-label="Delete document"
                      >
                        <DeleteIcon className="h-4 w-4 text-destructive" />
                      </IconButton>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><DescriptionIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No documents</p></div>)}
        </CardContent>
      </Card>
    </div>
  );
}
