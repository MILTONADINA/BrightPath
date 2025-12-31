import { Card } from "@/components/ui/card";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import MailIcon from "@mui/icons-material/Mail";
import PhoneIcon from "@mui/icons-material/Phone";
import SchoolIcon from "@mui/icons-material/School";
import VisibilityIcon from "@mui/icons-material/Visibility";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useNavigate } from "react-router-dom";
import { Checkbox } from "@/components/ui/checkbox";
import { Student } from "@/hooks/use-students";

interface StudentCardProps {
  student: Student;
  isSelected?: boolean;
  onSelect?: (id: string, selected: boolean) => void;
  onDelete?: (id: string) => void;
}

export function StudentCard({ student, isSelected, onSelect, onDelete }: StudentCardProps) {
  const navigate = useNavigate();

  const getStatusBadge = (status?: string) => {
    const variants: Record<string, "default" | "secondary" | "destructive"> = {
      active: "default",
      inactive: "secondary",
      graduated: "secondary",
      suspended: "destructive",
    };

    return (
      <Badge variant={variants[status || 'active'] || "default"} className="text-xs">
        {(status || 'active').charAt(0).toUpperCase() + (status || 'active').slice(1)}
      </Badge>
    );
  };

  return (
    <Card className="p-6 sm:p-5 md:p-4 hover:shadow-md transition-shadow animate-fade-in">
      <div className="flex items-start gap-4 sm:gap-3">
        {onSelect && (
          <Checkbox
            checked={isSelected}
            onCheckedChange={(checked) => onSelect(student.id, checked as boolean)}
            className="mt-1.5 sm:mt-1 min-h-[36px] min-w-[36px] sm:min-h-[28px] sm:min-w-[28px] md:min-h-[24px] md:min-w-[24px]"
          />
        )}

        <div className="flex-1 min-w-0">
          {/* Header */}
          <div className="flex items-start justify-between gap-3 sm:gap-2 mb-4 sm:mb-3">
            <div className="flex-1 min-w-0">
              <h3 className="font-semibold text-2xl sm:text-xl md:text-lg lg:text-base truncate">
                {student.first_name} {student.last_name}
              </h3>
              <p className="text-lg sm:text-base md:text-sm text-muted-foreground mt-1">
                {student.admission_number}
              </p>
            </div>
            {getStatusBadge(student.status)}
          </div>

          {/* Details */}
          <div className="space-y-3 sm:space-y-2 mb-5 sm:mb-4">
            <div className="flex items-center gap-3 sm:gap-2 text-lg sm:text-base md:text-sm">
              <SchoolIcon className="h-7 w-7 sm:h-6 sm:w-6 md:h-5 md:w-5 lg:h-4 lg:w-4 text-muted-foreground shrink-0" />
              <span className="text-muted-foreground">Class:</span>
              <span className="font-medium truncate">
                {student.student_enrollments?.[0]?.classes?.name || "Not assigned"}
              </span>
            </div>

            {student.email && (
              <div className="flex items-center gap-3 sm:gap-2 text-lg sm:text-base md:text-sm">
                <MailIcon className="h-7 w-7 sm:h-6 sm:w-6 md:h-5 md:w-5 lg:h-4 lg:w-4 text-muted-foreground shrink-0" />
                <a
                  href={`mailto:${student.email}`}
                  className="text-primary hover:underline truncate touch-manipulation min-h-[44px] sm:min-h-0 flex items-center"
                  onClick={(e) => e.stopPropagation()}
                >
                  {student.email}
                </a>
              </div>
            )}

            {student.phone && (
              <div className="flex items-center gap-3 sm:gap-2 text-lg sm:text-base md:text-sm">
                <PhoneIcon className="h-7 w-7 sm:h-6 sm:w-6 md:h-5 md:w-5 lg:h-4 lg:w-4 text-muted-foreground shrink-0" />
                <a
                  href={`tel:${student.phone}`}
                  className="text-primary hover:underline touch-manipulation min-h-[44px] sm:min-h-0 flex items-center"
                  onClick={(e) => e.stopPropagation()}
                >
                  {student.phone}
                </a>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex gap-3 sm:gap-2">
            <Button
              size="sm"
              variant="outline"
              className="flex-1 min-h-[56px] sm:min-h-[52px] md:min-h-[48px] lg:min-h-[40px] touch-manipulation text-lg sm:text-base md:text-sm"
              onClick={() => navigate(`/students/${student.id}`)}
            >
              <VisibilityIcon className="h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4 sm:mr-2 md:mr-2" />
              <span className="hidden sm:inline">View</span>
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="flex-1 min-h-[56px] sm:min-h-[52px] md:min-h-[48px] lg:min-h-[40px] touch-manipulation text-lg sm:text-base md:text-sm"
              onClick={() => navigate(`/students/${student.id}/edit`)}
            >
              <EditIcon className="h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4 sm:mr-2 md:mr-2" />
              <span className="hidden sm:inline">Edit</span>
            </Button>
            {onDelete && (
              <Button
                size="sm"
                variant="outline"
                className="min-h-[56px] sm:min-h-[52px] md:min-h-[48px] lg:min-h-[40px] min-w-[56px] sm:min-w-[52px] md:min-w-[48px] lg:min-w-[40px] touch-manipulation"
                onClick={() => onDelete(student.id)}
              >
                <DeleteIcon className="h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4" />
              </Button>
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}
