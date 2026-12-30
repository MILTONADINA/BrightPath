/**
 * Document Manager
 * Upload and manage documents with access tracking
 */

import { useRef, useState } from 'react';
import { ErrorState } from '@/components/shared/ErrorState';
import DescriptionIcon from '@mui/icons-material/Description';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import DeleteIcon from '@mui/icons-material/Delete';
import CircularProgress from '@mui/material/CircularProgress';
import IconButton from '@mui/material/IconButton';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import {
  useDocuments,
  useDeleteDocument,
  useUploadDocument,
} from '@/hooks/queries/useDocumentsAlumni';
import { DOCUMENTS_WRITE_AVAILABLE, type Document } from '@/lib/api/documents';
import { format } from 'date-fns';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import {
  DocumentUploadStatus,
  OFFLINE_UPLOAD_MESSAGE,
} from './document-upload-status';
import { useDocumentUploadFlow } from './document-upload-status.helpers';

import Box from '@mui/material/Box';

export default function DocumentManager() {
  const [page, setPage] = useState(1);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data, isLoading, error, refetch } = useDocuments({ page, limit: 25 });
  const deleteDocument = useDeleteDocument();
  const uploadDocument = useUploadDocument();
  // Feature 79 FR-004: progress + cancel, code-mapped states, online-only.
  const upload = useDocumentUploadFlow(uploadDocument.mutateAsync);
  const isOnline = useOnlineStatus();
  const uploading = upload.phase === 'uploading';

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Reset the input so selecting the same file again re-triggers onChange.
    e.target.value = '';
    if (!file || !isOnline) return;
    void upload.start(file);
  };

  if (isLoading) {
    return (
      <Box
        sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}
      >
        <CircularProgress size={32} sx={{ color: 'primary.main' }} />
      </Box>
    );
  }

  if (error) {
    // INV-TRUTH-001: a failed collection read cannot become an empty library.
    return (
      <ErrorState
        error={error}
        title="Documents unavailable"
        message="Please try again or contact support."
        retry={() => void refetch()}
      />
    );
  }
  const documents: Document[] = data?.items ?? [];
  const pageInfo = data?.pageInfo ?? { page, limit: 25, total: 0, hasMore: false };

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
          disabled={!DOCUMENTS_WRITE_AVAILABLE || uploading || !isOnline}
          title={
            !DOCUMENTS_WRITE_AVAILABLE
              ? 'Document upload is not available yet'
              : !isOnline
                ? OFFLINE_UPLOAD_MESSAGE
                : undefined
          }
        >
          <CloudUploadIcon sx={{ height: 16, width: 16, mr: 1 }} />
          {uploading ? 'Uploading...' : 'Upload Document'}
        </Button>
      </Box>
      <DocumentUploadStatus
        phase={upload.phase}
        progress={upload.progress}
        online={isOnline}
        onCancel={upload.cancel}
      />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' }, display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader
            sx={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 0,
              pb: 1,
            }}
          >
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Documents</CardTitle>
            <DescriptionIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{pageInfo.total}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader
            sx={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 0,
              pb: 1,
            }}
          >
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Size on This Page</CardTitle>
            <DescriptionIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>
              {formatFileSize(documents.reduce((sum, d) => sum + d.file_size, 0))}
            </Box>
          </CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader>
          <CardTitle>Documents</CardTitle>
          <CardDescription>
            {documents.length} shown of {pageInfo.total}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {documents.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Size</TableHead>
                  <TableHead>Uploaded</TableHead>
                  <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {documents.map((doc) => (
                  <TableRow key={doc.id}>
                    <TableCell sx={{ fontWeight: 500 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <DescriptionIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                        {doc.title}
                      </Box>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{doc.document_type}</Badge>
                    </TableCell>
                    <TableCell>{formatFileSize(doc.file_size)}</TableCell>
                    <TableCell>{format(new Date(doc.created_at), 'MMM d, yyyy')}</TableCell>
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
          ) : (
            <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
              <DescriptionIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} />
              <p>
                {DOCUMENTS_WRITE_AVAILABLE
                  ? 'No documents'
                  : 'Document management is not available yet'}
              </p>
            </Box>
          )}
        </CardContent>
      </Card>
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 1 }}>
        <Button
          variant="outline"
          size="sm"
          disabled={page <= 1}
          onClick={() => setPage((current) => current - 1)}
        >
          Previous
        </Button>
        <Box component="span" sx={{ color: 'text.secondary' }}>
          Page {pageInfo.page}
        </Box>
        <Button
          variant="outline"
          size="sm"
          disabled={!pageInfo.hasMore}
          onClick={() => setPage((current) => current + 1)}
        >
          Next
        </Button>
      </Box>
    </Box>
  );
}
