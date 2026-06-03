import DownloadIcon from "@mui/icons-material/Download";
import UploadIcon from "@mui/icons-material/Upload";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Box } from "@mui/material";
import type { EntityType } from "./importTypes";

interface FileUploadStepProps {
  entityType: EntityType;
  onEntityTypeChange: (type: EntityType) => void;
  onFileUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onDownloadTemplate: () => void;
  isProcessing: boolean;
}

export function FileUploadStep({
  entityType,
  onEntityTypeChange,
  onFileUpload,
  onDownloadTemplate,
  isProcessing,
}: FileUploadStepProps) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <div>
        <Label>Entity Type</Label>
        <Select
          value={entityType}
          onValueChange={(v) => onEntityTypeChange(v as EntityType)}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="students">Students</SelectItem>
            <SelectItem value="staff">Staff</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Box sx={{ border: '2px dashed', borderColor: 'divider', borderRadius: 2, p: 6, textAlign: 'center' }}>
        <UploadIcon sx={{ mx: 'auto', height: 48, width: 48, color: 'text.secondary', mb: 2 }} />
        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 2 }}>
          Upload CSV or Excel file
        </Box>
        <Input
          type="file"
          accept=".csv,.xlsx,.xls"
          onChange={onFileUpload}
          sx={{ display: 'none' }}
          id="file-upload"
        />
        <label htmlFor="file-upload">
          <Button asChild disabled={isProcessing}>
            <span>Choose file</span>
          </Button>
        </label>
      </Box>

      <Button
        variant="outline"
        onClick={onDownloadTemplate}
        sx={{ width: '100%' }}
      >
        <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />
        Download Template
      </Button>
    </Box>
  );
}
