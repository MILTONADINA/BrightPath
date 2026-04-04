/**
 * Student Action Buttons
 * View, Edit, and Delete action buttons for student table rows
 */

import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import VisibilityIcon from "@mui/icons-material/Visibility";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Box } from "@mui/material";
import { prodConsole } from "@/lib/production-logger";

interface StudentActionButtonsProps {
  studentId: string;
  onView: (id: string) => void;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
  isDeleting: boolean;
}

export function StudentActionButtons({ studentId, onView, onEdit, onDelete, isDeleting }: StudentActionButtonsProps) {
  return (
    <TooltipProvider>
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 0.5, gap: { md: 0.5 } }}>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              sx={{ height: { lg: 32 }, width: { lg: 32 }, touchAction: 'manipulation', '&:hover': { transform: 'scale(1.05)' } }}
              onClick={() => {
                try {
                  onView(studentId);
                } catch (error) {
                  prodConsole.error("Navigation error", error);
                }
              }}
              aria-label={`View details`}
            >
              <VisibilityIcon
                sx={{ height: { md: 16 }, width: { md: 16 } }}
                aria-hidden="true"
              />
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            <Box component="p" sx={{ fontSize: { sm: '0.875rem' } }}>
              View Details (V)
            </Box>
          </TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              sx={{ height: { lg: 32 }, width: { lg: 32 }, touchAction: 'manipulation', '&:hover': { transform: 'scale(1.05)' } }}
              onClick={() => {
                try {
                  onEdit(studentId);
                } catch (error) {
                  prodConsole.error("Navigation error", error);
                }
              }}
              aria-label={`Edit`}
            >
              <EditIcon
                sx={{ height: { md: 16 }, width: { md: 16 } }}
                aria-hidden="true"
              />
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            <Box component="p" sx={{ fontSize: { sm: '0.875rem' } }}>
              Edit Student (E)
            </Box>
          </TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              sx={{ height: { lg: 32 }, width: { lg: 32 }, touchAction: 'manipulation', '&:hover': { transform: 'scale(1.05)' } }}
              onClick={() => onDelete(studentId)}
              disabled={isDeleting}
              aria-label={`Delete`}
            >
              <DeleteIcon
                sx={{ height: { md: 16 }, width: { md: 16 } }}
                aria-hidden="true"
              />
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            <Box component="p" sx={{ fontSize: { sm: '0.875rem' } }}>Delete Student</Box>
          </TooltipContent>
        </Tooltip>
      </Box>
    </TooltipProvider>
  );
}
