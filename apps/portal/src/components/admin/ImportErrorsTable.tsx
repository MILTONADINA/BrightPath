/**
 * Import Details - Errors Table & Action Buttons
 */

import DownloadIcon from "@mui/icons-material/Download";
import RefreshIcon from "@mui/icons-material/Refresh";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Box } from "@mui/material";

interface ImportError {
  row: number;
  field?: string;
  value?: string;
  error: string;
  reason?: string;
}

interface ImportErrorsTableProps {
  errors: ImportError[];
  totalRecords: number;
  processedRecords: number;
  failedRecords: number;
  onDownloadFailedRows: () => void;
  onReimportFailed: () => void;
  isDownloading: boolean;
}

export function ImportErrorsTable({
  errors,
  totalRecords,
  processedRecords,
  failedRecords,
  onDownloadFailedRows,
  onReimportFailed,
  isDownloading,
}: ImportErrorsTableProps) {
  if (errors.length === 0) return null;

  return (
    <>
      <Tabs defaultValue="errors" sx={{ borderTop: 1, borderColor: 'divider', pt: 2 }}>
        <TabsList>
          <TabsTrigger value="errors">
            Errors ({errors.length})
          </TabsTrigger>
          <TabsTrigger value="summary">Summary</TabsTrigger>
        </TabsList>
        <TabsContent value="errors" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ borderRadius: 1, border: 1, borderColor: 'divider' }}>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Row</TableHead>
                  <TableHead>Field</TableHead>
                  <TableHead>Value</TableHead>
                  <TableHead>Error</TableHead>
                  <TableHead>Reason</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {errors.map((error, index) => (
                  <TableRow key={`${error.row}-${error.field || 'unknown'}-${index}`}>
                    <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>
                      {error.row}
                    </TableCell>
                    <TableCell sx={{ fontWeight: 500 }}>
                      {error.field || "N/A"}
                    </TableCell>
                    <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.75rem', maxWidth: '150px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {error.value || "N/A"}
                    </TableCell>
                    <TableCell sx={{ color: 'error.main' }}>
                      {error.error}
                    </TableCell>
                    <TableCell sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                      {error.reason || "\u2014"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
        </TabsContent>
        <TabsContent value="summary" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ borderRadius: 2, bgcolor: 'grey.100', p: 2 }}>
            <Box component="h4" sx={{ fontWeight: 500, mb: 1 }}>Import Summary</Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, fontSize: '0.875rem' }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Total Records:</span>
                <strong>{totalRecords}</strong>
              </Box>
              <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Processed:</span>
                <Box component="strong" sx={{ color: 'success.main' }}>
                  {processedRecords} (
                  {totalRecords > 0 ? Math.round((processedRecords / totalRecords) * 100) : 0}%)
                </Box>
              </Box>
              <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Failed:</span>
                <Box component="strong" sx={{ color: 'error.main' }}>
                  {failedRecords} (
                  {totalRecords > 0 ? Math.round((failedRecords / totalRecords) * 100) : 0}%)
                </Box>
              </Box>
            </Box>
          </Box>
        </TabsContent>
      </Tabs>

      {/* Action Buttons */}
      <Box sx={{ borderTop: 1, borderColor: 'divider', pt: 2, display: 'flex', gap: 1, justifyContent: 'flex-end' }}>
        <Button
          variant="outline"
          onClick={onDownloadFailedRows}
          disabled={isDownloading}
        >
          <DownloadIcon
            sx={{ mr: 1, height: 16, width: 16, ...(isDownloading && { animation: 'spin 1s linear infinite' }) }}
          />
          {isDownloading ? "Downloading..." : "Download Failed Rows"}
        </Button>
        <Button onClick={onReimportFailed} disabled={isDownloading}>
          <RefreshIcon
            sx={{ mr: 1, height: 16, width: 16, ...(isDownloading && { animation: 'spin 1s linear infinite' }) }}
          />
          Re-import Failed Records
        </Button>
      </Box>
    </>
  );
}
