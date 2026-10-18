/**
 * Step 1: File upload with drag-and-drop and template download.
 */

import Box from "@mui/material/Box";
import DownloadIcon from "@mui/icons-material/Download";
import TableChartIcon from "@mui/icons-material/TableChart";
import UploadIcon from "@mui/icons-material/Upload";
import { Button } from "@/components/ui/button";

interface UploadStepProps {
  onFileUpload: (file: File) => Promise<void>;
  onDownloadTemplate: () => Promise<void>;
}

export function UploadStep({
  onFileUpload,
  onDownloadTemplate,
}: UploadStepProps) {
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
      <Box
        sx={{
          border: 2,
          borderStyle: "dashed",
          borderColor: "divider",
          borderRadius: 2,
          p: 6,
          textAlign: "center",
          transition: "border-color 150ms",
          "&:hover": { borderColor: "primary.main" },
        }}
        onDragOver={(e) => {
          e.preventDefault();
          e.stopPropagation();
        }}
        onDrop={(e) => {
          e.preventDefault();
          e.stopPropagation();
          const file = e.dataTransfer.files?.[0];
          if (file) void onFileUpload(file);
        }}
      >
        <UploadIcon
          sx={{ mx: "auto", height: 48, width: 48, color: "text.secondary", mb: 2 }}
        />
        <Box
          component="p"
          sx={{ fontSize: "0.875rem", color: "text.secondary", mb: 1 }}
        >
          Drag and drop your file here, or
        </Box>
        <Box
          component="input"
          type="file"
          accept=".csv,.tsv,.xlsx,.xls"
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
            const file = e.target.files?.[0];
            if (file) void onFileUpload(file);
          }}
          sx={{ display: "none" }}
          id="file-upload"
          aria-label="Upload import file"
        />
        <label htmlFor="file-upload">
          <Button asChild sx={{ cursor: "pointer" }}>
            <span>Choose file</span>
          </Button>
        </label>
        <Box
          component="p"
          sx={{ fontSize: "0.75rem", color: "text.secondary", mt: 1 }}
        >
          Supported formats: CSV, TSV, Excel (.xlsx, .xls)
        </Box>
      </Box>

      <Box
        sx={{
          border: 1,
          borderColor: "divider",
          borderRadius: 2,
          p: 3,
          bgcolor: "action.hover",
        }}
      >
        <Box sx={{ display: "flex", alignItems: "flex-start", gap: 2 }}>
          <TableChartIcon
            sx={{ height: 32, width: 32, color: "primary.main", mt: 0.5 }}
          />
          <Box sx={{ flex: 1 }}>
            <Box component="h3" sx={{ fontWeight: 500, mb: 1 }}>
              Need a template?
            </Box>
            <Box
              component="p"
              sx={{ fontSize: "0.875rem", color: "text.secondary", mb: 2 }}
            >
              Download our Excel template with pre-filled examples and required
              columns. Fill it in and upload to import your data.
            </Box>
            <Button variant="outline" size="sm" onClick={() => { void onDownloadTemplate(); }}>
              <DownloadIcon sx={{ height: 16, width: 16, mr: 1 }} />
              Download Template
            </Button>
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
