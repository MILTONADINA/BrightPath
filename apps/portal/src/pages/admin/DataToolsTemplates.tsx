import DownloadIcon from "@mui/icons-material/Download";
import UploadIcon from "@mui/icons-material/Upload";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { prodConsole } from "@/lib/production-logger";
import {
  downloadStudentsTemplate,
  downloadStaffTemplate,
  downloadClassesTemplate,
  downloadFeesTemplate
} from "@/lib/templates/csv-templates";
import Box from "@mui/material/Box";

export const TEMPLATES = [
  {
    name: "Students Import",
    type: "students",
    description: "Bulk import student records with guardian info",
    download: downloadStudentsTemplate,
  },
  {
    name: "Staff Import",
    type: "staff",
    description: "Bulk import staff with roles and departments",
    download: downloadStaffTemplate,
  },
  {
    name: "Classes & Sections",
    type: "classes",
    description: "Import class structures and sections",
    download: downloadClassesTemplate,
  },
  {
    name: "Fee Structures",
    type: "fees",
    description: "Import fee profiles and structures",
    download: downloadFeesTemplate,
  },
];

function handleTemplateDownload(template: typeof TEMPLATES[0]) {
  try {
    template.download();
    toast.success(`${template.name} template downloaded`);
  } catch (error) {
    prodConsole.error("Template download failed:", error);
    toast.error("Failed to download template");
  }
}

export function CsvTemplatesCard() {
  return (
    <Card>
      <CardHeader>
        <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <DownloadIcon sx={{ height: 20, width: 20 }} />
          CSV Templates
        </CardTitle>
        <CardDescription>
          Download templates for bulk data imports
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' }, display: 'grid', gap: 2 }}>
          {TEMPLATES.map((template) => (
            <Box
              key={template.type} sx={{ transition: 'color 150ms, background-color 150ms', border: 1, borderColor: 'divider', borderRadius: '8px', p: 2, '&:hover': { bgcolor: 'action.hover' } }}>
              <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, flex: 1 }}>
                  <Box component="h4" sx={{ fontWeight: 500 }}>{template.name}</Box>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{template.description}</Box>
                </Box>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleTemplateDownload(template)}
                  sx={{ ml: 1, flexShrink: 0 }}
                >
                  <DownloadIcon sx={{ height: 16, width: 16 }} />
                </Button>
              </Box>
            </Box>
          ))}
        </Box>
      </CardContent>
    </Card>
  );
}

interface BulkImportCardProps {
  onOpenImport: (type: string) => void;
}

export function BulkImportCard({ onOpenImport }: BulkImportCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <UploadIcon sx={{ height: 20, width: 20 }} />
          Bulk Import
        </CardTitle>
        <CardDescription>
          Upload CSV files to import data in bulk
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' }, display: 'grid', gap: 2 }}>
          {TEMPLATES.map((template) => (
            <Button
              key={template.type}
              variant="outline"
              sx={{ height: 'auto', p: 2, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 1 }}
              onClick={() => onOpenImport(template.type)}
            >
              <UploadIcon sx={{ height: 20, width: 20, color: 'primary.main' }} />
              <Box sx={{ textAlign: 'left' }}>
                <Box component="p" sx={{ fontWeight: 500 }}>Import {template.name.replace(" Import", "")}</Box>
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
                  Upload CSV or Excel file
                </Box>
              </Box>
            </Button>
          ))}
        </Box>
      </CardContent>
    </Card>
  );
}
