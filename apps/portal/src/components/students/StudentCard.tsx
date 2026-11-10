import React from "react";
import Box from "@mui/material/Box";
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
import type { RawStudentRow } from "./normalizeStudentRows";
import {  } from "@mui/material";

export interface StudentCardStudent extends RawStudentRow {
  id: string;
  first_name?: string;
  last_name?: string;
  admission_number?: string | null;
  email?: string | null;
  phone?: string | null;
}

interface StudentCardProps {
  student: StudentCardStudent;
  isSelected?: boolean;
  onSelect?: (id: string, selected: boolean) => void;
  onDelete?: (id: string) => void;
}

export const StudentCard = React.memo(function StudentCard({ student, isSelected, onSelect, onDelete }: StudentCardProps) {
  const navigate = useNavigate();

  const getStatusBadge = (status?: string) => {
    const variants: Record<string, "default" | "secondary" | "destructive"> = {
      active: "default",
      inactive: "secondary",
      graduated: "secondary",
      suspended: "destructive",
    };

    return (
      <Badge variant={variants[status || 'active'] || "default"} sx={{ fontSize: '0.75rem' }}>
        {(status || 'active').charAt(0).toUpperCase() + (status || 'active').slice(1)}
      </Badge>
    );
  };

  return (

    <Card sx={{ p: { md: 2 }, transition: 'box-shadow 150ms', '&:hover': { boxShadow: 4 } }}>
      <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: { xs: 2, sm: 1.5 } }}>
        {onSelect && (
          <Checkbox
            checked={isSelected}
            onCheckedChange={(checked) => onSelect(student.id, checked as boolean)}
            sx={{ mt: { sm: 0.5 }, minHeight: { md: '24px' }, minWidth: { md: '24px' } }}
          />
        )}

        <Box sx={{ flex: 1, minWidth: 0 }}>
          {/* Header */}
          <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: { xs: 1.5, sm: 1 }, mb: { xs: 2, sm: 1.5 } }}>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Box component="h3" sx={{ fontWeight: 600, fontSize: { lg: '1rem' }, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {student.first_name} {student.last_name}
              </Box>
              <Box component="p" sx={{ fontSize: { md: '0.875rem' }, color: 'text.secondary', mt: 0.5 }}>
                {student.admission_number}
              </Box>
            </Box>
            {getStatusBadge(student.status ?? student.current_status ?? undefined)}
          </Box>

          {/* Details */}
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 1.5, sm: 1 }, mb: { xs: 2.5, sm: 2 } }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1.5, sm: 1 }, fontSize: { md: '0.875rem' } }}>
              <SchoolIcon sx={{ height: { lg: 16 }, width: { lg: 16 }, color: 'text.secondary', flexShrink: 0 }} />
              <Box component="span" sx={{ color: 'text.secondary' }}>Class:</Box>
              <Box component="span" sx={{ fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {student.student_enrollments?.[0]?.class_sections?.classes?.name || "Not assigned"}
              </Box>
            </Box>

            {student.email && (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1.5, sm: 1 }, fontSize: { md: '0.875rem' } }}>
                <MailIcon sx={{ height: { lg: 16 }, width: { lg: 16 }, color: 'text.secondary', flexShrink: 0 }} />
                <Box component="a"
                  href={`mailto:${student.email}`}
                  sx={{ color: 'primary.main', touchAction: 'manipulation', '&:hover': { textDecoration: 'underline' }, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'flex', alignItems: 'center' }}
                  onClick={(e) => e.stopPropagation()}
                >
                  {student.email}
                </Box>
              </Box>
            )}

            {student.phone && (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1.5, sm: 1 }, fontSize: { md: '0.875rem' } }}>
                <PhoneIcon sx={{ height: { lg: 16 }, width: { lg: 16 }, color: 'text.secondary', flexShrink: 0 }} />
                <Box component="a"
                  href={`tel:${student.phone}`}
                  sx={{ color: 'primary.main', touchAction: 'manipulation', '&:hover': { textDecoration: 'underline' }, display: 'flex', alignItems: 'center' }}
                  onClick={(e) => e.stopPropagation()}
                >
                  {student.phone}
                </Box>
              </Box>
            )}
          </Box>

          {/* Actions */}
          <Box sx={{ display: 'flex', gap: { xs: 1.5, sm: 1 } }}>
            <Button
              size="sm"
              variant="outline"
              sx={{ flex: 1, minHeight: { lg: '40px' }, fontSize: { md: '0.875rem' }, touchAction: 'manipulation' }}
              onClick={() => { void navigate(`/students/${student.id}/details`); /* void: router navigation does not reject unhandled */ }}
            >
              <VisibilityIcon sx={{ height: { md: 16 }, width: { md: 16 }, mr: { md: 1 } }} />
              <Box component="span" sx={{ display: { sm: 'inline' } }}>View</Box>
            </Button>
            <Button
              size="sm"
              variant="outline"
              sx={{ flex: 1, minHeight: { lg: '40px' }, fontSize: { md: '0.875rem' }, touchAction: 'manipulation' }}
              onClick={() => { void navigate(`/students/${student.id}/details`); /* void: router navigation does not reject unhandled */ }}
            >
              <EditIcon sx={{ height: { md: 16 }, width: { md: 16 }, mr: { md: 1 } }} />
              <Box component="span" sx={{ display: { sm: 'inline' } }}>Edit</Box>
            </Button>
            {onDelete && (
              <Button
                size="sm"
                variant="outline"
                sx={{ minHeight: { lg: '40px' }, minWidth: { lg: '40px' }, touchAction: 'manipulation' }}
                onClick={() => onDelete(student.id)}
              >
                <DeleteIcon sx={{ height: { md: 16 }, width: { md: 16 } }} />
              </Button>
            )}
          </Box>
        </Box>
      </Box>
    </Card>
  );
});
