/**
 * Import Details - Summary Section & Stats Grid
 */

import AccessTimeIcon from '@mui/icons-material/AccessTime';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import DescriptionIcon from '@mui/icons-material/Description';
import { Badge } from '@/components/ui/badge';
import { format } from 'date-fns';
import { Box } from '@mui/material';
import type { ImportDetails } from '@/lib/api/imports';

interface ImportSummarySectionProps {
  importDetails: ImportDetails;
  getStatusIcon: (status: string) => React.ReactNode;
  getStatusVariant: (status: string) => 'default' | 'destructive' | 'secondary';
}

export function ImportSummarySection({
  importDetails,
  getStatusIcon,
  getStatusVariant,
}: ImportSummarySectionProps) {
  return (
    <>
      {/* Summary Section */}
      <Box
        sx={{
          display: 'grid',
          gap: 2,
          gridTemplateColumns: { md: 'repeat(2, 1fr)' },
        }}
      >
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1,
              fontSize: '0.875rem',
              color: 'text.secondary',
            }}
          >
            <DescriptionIcon sx={{ height: 16, width: 16 }} />
            <span>File Name</span>
          </Box>
          <Box component="p" sx={{ fontWeight: 500 }}>
            {importDetails.file_name}
          </Box>
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1,
              fontSize: '0.875rem',
              color: 'text.secondary',
            }}
          >
            <Badge variant="outline" sx={{ textTransform: 'capitalize' }}>
              {importDetails.entity_type}
            </Badge>
            <span>Type</span>
          </Box>
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1,
              fontSize: '0.875rem',
              color: 'text.secondary',
            }}
          >
            <CheckCircleIcon sx={{ height: 16, width: 16 }} />
            <span>Status</span>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            {getStatusIcon(importDetails.status ?? 'pending')}
            <Badge variant={getStatusVariant(importDetails.status ?? 'pending')}>
              {importDetails.status ?? 'pending'}
            </Badge>
          </Box>
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1,
              fontSize: '0.875rem',
              color: 'text.secondary',
            }}
          >
            <AccessTimeIcon sx={{ height: 16, width: 16 }} />
            <span>Started</span>
          </Box>
          <Box component="p" sx={{ fontSize: '0.875rem' }}>
            {format(new Date(importDetails.created_at || new Date()), 'PPpp')}
          </Box>
          {importDetails.completed_at && (
            <>
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1,
                  fontSize: '0.875rem',
                  color: 'text.secondary',
                  mt: 1,
                }}
              >
                <AccessTimeIcon sx={{ height: 16, width: 16 }} />
                <span>Completed</span>
              </Box>
              <Box component="p" sx={{ fontSize: '0.875rem' }}>
                {format(new Date(importDetails.completed_at), 'PPpp')}
              </Box>
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
                Duration:{' '}
                {Math.round(
                  (new Date(importDetails.completed_at).getTime() -
                    new Date(importDetails.created_at || new Date()).getTime()) /
                    1000
                )}{' '}
                seconds
              </Box>
            </>
          )}
        </Box>
      </Box>

      {/* Statistics */}
      <Box
        sx={{
          display: 'grid',
          gap: 2,
          gridTemplateColumns: { md: 'repeat(4, 1fr)' },
          borderTop: 1,
          borderColor: 'divider',
          pt: 2,
        }}
      >
        <Box sx={{ textAlign: 'center' }}>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'primary.main' }}>
            {importDetails.total_records ?? 0}
          </Box>
          <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Total Records</Box>
        </Box>
        <Box sx={{ textAlign: 'center' }}>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'success.main' }}>
            {importDetails.processed_records ?? 0}
          </Box>
          <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Processed</Box>
        </Box>
        <Box sx={{ textAlign: 'center' }}>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'error.main' }}>
            {importDetails.failed_records ?? 0}
          </Box>
          <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Failed</Box>
        </Box>
        <Box sx={{ textAlign: 'center' }}>
          <Box
            sx={{
              fontSize: '1.5rem',
              fontWeight: 700,
              color: 'text.secondary',
            }}
          >
            {importDetails.file_size ? `${Math.round(importDetails.file_size / 1024)} KB` : 'N/A'}
          </Box>
          <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>File Size</Box>
        </Box>
      </Box>
    </>
  );
}

interface ImportSummaryBoxProps {
  importDetails: ImportDetails;
}

export function ImportSummaryBox({ importDetails }: ImportSummaryBoxProps) {
  return (
    <Box sx={{ borderRadius: 2, bgcolor: 'grey.100', p: 2 }}>
      <Box component="h4" sx={{ fontWeight: 500, mb: 1 }}>
        Import Summary
      </Box>
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          gap: 1,
          fontSize: '0.875rem',
        }}
      >
        <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
          <span>Total Records:</span>
          <strong>{importDetails.total_records ?? 0}</strong>
        </Box>
        <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
          <span>Processed:</span>
          <Box component="strong" sx={{ color: 'success.main' }}>
            {importDetails.processed_records ?? 0} (
            {(importDetails.total_records ?? 0) > 0
              ? Math.round(
                  ((importDetails.processed_records ?? 0) / (importDetails.total_records ?? 1)) *
                    100
                )
              : 0}
            %)
          </Box>
        </Box>
        {(importDetails.failed_records ?? 0) > 0 && (
          <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>Failed:</span>
            <Box component="strong" sx={{ color: 'error.main' }}>
              {importDetails.failed_records ?? 0}
            </Box>
          </Box>
        )}
      </Box>
    </Box>
  );
}
