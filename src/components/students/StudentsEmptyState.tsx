import Box from "@mui/material/Box";
import { Button } from "@/components/ui/button";
import AddIcon from "@mui/icons-material/Add";
import PeopleIcon from "@mui/icons-material/People";
import UploadIcon from "@mui/icons-material/Upload";
import { Card } from "@/components/ui/card";

interface StudentsEmptyStateProps {
  onAddStudent: () => void;
  onBulkImport?: () => void;
  canManage?: boolean;
}

export function StudentsEmptyState({
  onAddStudent,
  onBulkImport,
  canManage = true
}: StudentsEmptyStateProps) {
  return (
    {/* TODO: animate-fade-in - Tailwind custom animation, use MUI Fade if needed */}
    <Card sx={{ p: 6, textAlign: 'center' }}>
      <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', maxWidth: '28rem', mx: 'auto' }}>
        {/* TODO: bg-primary/10 alpha color - approximated */}
        <Box sx={{ height: 80, width: 80, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', mb: 3, bgcolor: 'primary.light', opacity: 0.8 }}>
          <PeopleIcon sx={{ height: 40, width: 40, color: 'primary.main' }} />
        </Box>

        <Box component="h3" sx={{ fontSize: '1.5rem', fontWeight: 600, mb: 1 }}>No students yet</Box>
        <Box component="p" sx={{ color: 'text.secondary', mb: 3 }}>
          {canManage
            ? "Get started by adding your first student or importing multiple students at once."
            : "There are no students in the system yet."}
        </Box>

        {canManage && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, width: '100%' ,  flexDirection: { sm: 'row' }, width: { sm: 'auto' } }}>
            <Button
              onClick={onAddStudent}
              sx={{ minHeight: '44px', width: { sm: 'auto' } }}
            >
              <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Add First Student
            </Button>

            {onBulkImport && (
              <Button
                variant="outline"
                onClick={onBulkImport}
                sx={{ minHeight: '44px', width: { sm: 'auto' } }}
              >
                <UploadIcon sx={{ mr: 1, height: 16, width: 16 }} />
                Bulk Import
              </Button>
            )}
          </Box>
        )}
      </Box>
    </Card>
  );
}
