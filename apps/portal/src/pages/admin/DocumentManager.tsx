/**
 * Document Manager
 * Upload and manage documents with access tracking
 */

import { useRef, useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import FolderIcon from "@mui/icons-material/Folder";
import DescriptionIcon from "@mui/icons-material/Description";
import CloudUploadIcon from "@mui/icons-material/CloudUpload";
import VisibilityIcon from "@mui/icons-material/Visibility";
import DeleteIcon from "@mui/icons-material/Delete";
import CircularProgress from "@mui/material/CircularProgress";
import IconButton from "@mui/material/IconButton";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useDocuments, useDocumentFolders, useDeleteDocument, useUploadDocument } from "@/hooks/queries/useDocumentsAlumni";
import { DOCUMENTS_WRITE_AVAILABLE } from "@/lib/api/documents";
import { format } from "date-fns";

import Box from "@mui/material/Box";

interface Document { id: string; name: string; file_type: string; file_size: number; folder_id?: string; created_at: string; download_count?: number; }
interface Folder { id: string; name: string; document_count?: number; }

export default function DocumentManager() {
  const [selectedFolder, setSelectedFolder] = useState<string | undefined>();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data: documents, isLoading, error, } = useDocuments({ folder: selectedFolder });
  const { data: folders, } = useDocumentFolders();
  const deleteDocument = useDeleteDocument();
  const uploadDocument = useUploadDocument();

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Reset the input so selecting the same file again re-triggers onChange.
    e.target.value = "";
    if (!file) return;
    uploadDocument.mutate({
      title: file.name,
      document_type: "other",
      file,
      folder: selectedFolder,
    });
  };

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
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
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <PageHeader title="Document Manager" description="Upload and manage documents" />
        <input
          ref={fileInputRef}
          type="file"
          hidden
          onChange={handleFileSelected}
          aria-hidden="true"
        />
        <Button
          onClick={() => fileInputRef.current?.click()}
          disabled={!DOCUMENTS_WRITE_AVAILABLE || uploadDocument.isPending}
          title={DOCUMENTS_WRITE_AVAILABLE ? undefined : "Document upload is not available yet"}
        >
          <CloudUploadIcon sx={{ height: 16, width: 16, mr: 1 }} />
          {uploadDocument.isPending ? "Uploading..." : "Upload Document"}
        </Button>
      </Box>

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Documents</CardTitle>
            <DescriptionIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedDocs.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Folders</CardTitle>
            <FolderIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedFolders.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Downloads</CardTitle>
            <VisibilityIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{typedDocs.reduce((sum, d) => sum + (d.download_count || 0), 0)}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Size</CardTitle>
            <DescriptionIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{formatFileSize(typedDocs.reduce((sum, d) => sum + (d.file_size || 0), 0))}</Box></CardContent>
        </Card>
      </Box>

      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
        <Button variant={!selectedFolder ? "default" : "outline"} size="sm" onClick={() => setSelectedFolder(undefined)}>All</Button>
        {typedFolders.map(folder => (
          <Button key={folder.id} variant={selectedFolder === folder.id ? "default" : "outline"} size="sm" onClick={() => setSelectedFolder(folder.id)}>
            <FolderIcon sx={{ height: 16, width: 16, mr: 0.5 }} />{folder.name}
          </Button>
        ))}
      </Box>

      <Card>
        <CardHeader><CardTitle>Documents</CardTitle><CardDescription>{typedDocs.length} documents</CardDescription></CardHeader>
        <CardContent>
          {typedDocs.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Type</TableHead><TableHead>Size</TableHead><TableHead>Uploaded</TableHead><TableHead sx={{ textAlign: 'center' }}>Downloads</TableHead><TableHead sx={{ textAlign: 'right' }}>Actions</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedDocs.map((doc) => (
                  <TableRow key={doc.id}>
                    <TableCell sx={{ fontWeight: 500 }}><Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><DescriptionIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />{doc.name}</Box></TableCell>
                    <TableCell><Badge variant="outline">{doc.file_type}</Badge></TableCell>
                    <TableCell>{formatFileSize(doc.file_size)}</TableCell>
                    <TableCell>{format(new Date(doc.created_at), "MMM d, yyyy")}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{doc.download_count || 0}</TableCell>
                    <TableCell sx={{ textAlign: 'right' }}>
                      <IconButton 
                        size="small" 
                        onClick={() => deleteDocument.mutate(doc.id)}
                        aria-label="Delete document"
                      >
                        <DeleteIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
                      </IconButton>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><DescriptionIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>{DOCUMENTS_WRITE_AVAILABLE ? "No documents" : "Document management is not available yet"}</p></Box>)}
        </CardContent>
      </Card>
    </Box>
  );
}
