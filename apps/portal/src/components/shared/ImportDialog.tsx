import { useState } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import DescriptionIcon from "@mui/icons-material/Description";
import DownloadIcon from "@mui/icons-material/Download";
import UploadIcon from "@mui/icons-material/Upload";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { serializeCsvRows } from "@/lib/csv/serializeCsv";
import { reportActionError } from "./guardAction";

interface ImportDialogProps {
  title: string;
  description: string;
  templateFields: string[];
  onImport: (file: File) => Promise<void>;
  isImporting?: boolean;
}

export function ImportDialog({
  title,
  description,
  templateFields,
  onImport,
  isImporting = false,
}: ImportDialogProps) {
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
    }
  };

  const handleImport = async () => {
    if (!file) return;

    try {
      await onImport(file);
      setFile(null);
      setOpen(false);
    } catch (error) {
      reportActionError(error, "Import failed");
    }
  };

  const downloadTemplate = () => {
    const csvContent = `${serializeCsvRows([templateFields])}\r\n`;
    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "import_template.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <UploadIcon sx={{ height: '1rem', width: '1rem', mr: 1 }} />
          Import
        </Button>
      </DialogTrigger>
      <DialogContent sx={{ maxWidth: { sm: '500px' } }}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <Box sx={{ '& > * + *': { mt: 2 }, py: 2 }}>
          <Alert>
            <DescriptionIcon sx={{ height: '1rem', width: '1rem' }} />
            <AlertDescription>
              Upload a CSV file with the required columns. Download the template
              below to ensure correct formatting.
            </AlertDescription>
          </Alert>

          <Box sx={{ '& > * + *': { mt: 1 } }}>
            <Label htmlFor="file">CSV File</Label>
            <Input
              id="file"
              type="file"
              accept=".csv"
              onChange={handleFileChange}
              disabled={isImporting}
            />
            {file && (
              <Typography sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                Selected: {file.name}
              </Typography>
            )}
          </Box>

          <Button
            variant="outline"
            onClick={downloadTemplate}
            sx={{ width: '100%' }}
          >
            <DownloadIcon sx={{ height: '1rem', width: '1rem', mr: 1 }} />
            Download Template
          </Button>

          <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end' }}>
            <Button
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={isImporting}
            >
              Cancel
            </Button>
            <Button
              onClick={() => { void handleImport(); /* handleImport catches its own errors */ }}
              disabled={!file || isImporting}
            >
              {isImporting ? "Importing..." : "Import"}
            </Button>
          </Box>
        </Box>
      </DialogContent>
    </Dialog>
  );
}
