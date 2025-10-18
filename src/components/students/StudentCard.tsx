import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Eye, Edit, Trash2, Phone, Mail, GraduationCap } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Checkbox } from "@/components/ui/checkbox";

interface StudentCardProps {
  student: any;
  isSelected?: boolean;
  onSelect?: (id: string, selected: boolean) => void;
  onDelete?: (id: string) => void;
}

export function StudentCard({ student, isSelected, onSelect, onDelete }: StudentCardProps) {
  const navigate = useNavigate();

  const getStatusBadge = (status: string) => {
    const variants: Record<string, "default" | "secondary" | "destructive"> = {
      active: "default",
      inactive: "secondary",
      graduated: "secondary",
      suspended: "destructive",
    };

    return (
      <Badge variant={variants[status] || "default"} className="text-xs">
        {status.charAt(0).toUpperCase() + status.slice(1)}
      </Badge>
    );
  };

  return (
    <Card className="p-3 sm:p-4 hover:shadow-md transition-shadow animate-fade-in">
      <div className="flex items-start gap-2 sm:gap-3">
        {onSelect && (
          <Checkbox
            checked={isSelected}
            onCheckedChange={(checked) => onSelect(student.id, checked as boolean)}
            className="mt-1 min-h-[28px] min-w-[28px] sm:min-h-[24px] sm:min-w-[24px]"
          />
        )}
        
        <div className="flex-1 min-w-0">
          {/* Header */}
          <div className="flex items-start justify-between gap-2 mb-2 sm:mb-3">
            <div className="flex-1 min-w-0">
              <h3 className="font-semibold text-base sm:text-base truncate">
                {student.profile?.full_name}
              </h3>
              <p className="text-sm sm:text-sm text-muted-foreground">
                {student.admission_number}
              </p>
            </div>
            {getStatusBadge(student.status)}
          </div>

          {/* Details */}
          <div className="space-y-1.5 sm:space-y-2 mb-3 sm:mb-4">
            <div className="flex items-center gap-2 text-sm sm:text-sm">
              <GraduationCap className="h-4 w-4 sm:h-4 sm:w-4 text-muted-foreground shrink-0" />
              <span className="text-muted-foreground">Class:</span>
              <span className="font-medium truncate">
                {student.enrollments?.[0]?.class_section?.name || "Not assigned"}
              </span>
            </div>
            
            {student.profile?.email && (
              <div className="flex items-center gap-2 text-sm sm:text-sm">
                <Mail className="h-4 w-4 sm:h-4 sm:w-4 text-muted-foreground shrink-0" />
                <a 
                  href={`mailto:${student.profile.email}`}
                  className="text-primary hover:underline truncate touch-manipulation"
                  onClick={(e) => e.stopPropagation()}
                >
                  {student.profile.email}
                </a>
              </div>
            )}
            
            {student.profile?.phone && (
              <div className="flex items-center gap-2 text-sm sm:text-sm">
                <Phone className="h-4 w-4 sm:h-4 sm:w-4 text-muted-foreground shrink-0" />
                <a 
                  href={`tel:${student.profile.phone}`}
                  className="text-primary hover:underline touch-manipulation"
                  onClick={(e) => e.stopPropagation()}
                >
                  {student.profile.phone}
                </a>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex gap-1.5 sm:gap-2">
            <Button
              size="sm"
              variant="outline"
              className="flex-1 min-h-[44px] sm:min-h-[40px] touch-manipulation text-sm"
              onClick={() => navigate(`/students/${student.id}`)}
            >
              <Eye className="h-4 w-4 sm:mr-2" />
              <span className="hidden sm:inline">View</span>
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="flex-1 min-h-[44px] sm:min-h-[40px] touch-manipulation text-sm"
              onClick={() => navigate(`/students/${student.id}/edit`)}
            >
              <Edit className="h-4 w-4 sm:mr-2" />
              <span className="hidden sm:inline">Edit</span>
            </Button>
            {onDelete && (
              <Button
                size="sm"
                variant="outline"
                className="min-h-[44px] sm:min-h-[40px] min-w-[44px] sm:min-w-[40px] touch-manipulation"
                onClick={() => onDelete(student.id)}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}
