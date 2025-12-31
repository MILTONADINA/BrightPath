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
    <Card className="p-12 text-center animate-fade-in">
      <div className="flex flex-col items-center max-w-md mx-auto">
        <div className="h-20 w-20 rounded-full bg-primary/10 flex items-center justify-center mb-6">
          <PeopleIcon className="h-10 w-10 text-primary" />
        </div>
        
        <h3 className="text-2xl font-semibold mb-2">No students yet</h3>
        <p className="text-muted-foreground mb-6">
          {canManage 
            ? "Get started by adding your first student or importing multiple students at once."
            : "There are no students in the system yet."}
        </p>

        {canManage && (
          <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
            <Button 
              onClick={onAddStudent}
              className="min-h-[44px] w-full sm:w-auto"
            >
              <AddIcon className="mr-2 h-4 w-4" />
              Add First Student
            </Button>
            
            {onBulkImport && (
              <Button 
                variant="outline"
                onClick={onBulkImport}
                className="min-h-[44px] w-full sm:w-auto"
              >
                <UploadIcon className="mr-2 h-4 w-4" />
                Bulk Import
              </Button>
            )}
          </div>
        )}
      </div>
    </Card>
  );
}
