import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DeleteIcon from "@mui/icons-material/Delete";
import DescriptionIcon from "@mui/icons-material/Description";
import EditIcon from "@mui/icons-material/Edit";
import LockIcon from "@mui/icons-material/Lock";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import PeopleIcon from "@mui/icons-material/People";
import SendIcon from "@mui/icons-material/Send";
import VisibilityIcon from "@mui/icons-material/Visibility";
import { useNavigate } from "react-router-dom";
import { format } from "date-fns";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { AssignmentStatus } from "@/types/database";
import Box from "@mui/material/Box";

interface Assignment {
  id: string;
  title: string;
  status: AssignmentStatus;
  due_date: string | null;
  total_points?: number;
  submission_count?: number;
  graded_count?: number;
  course?: { id?: string; name?: string } | null;
  class_section?: { name?: string } | null;
}

function getStatusBadge(status: AssignmentStatus) {
  switch (status) {
    case "draft":
      return <Badge variant="outline">Draft</Badge>;
    case "published":
      return (
        <Badge variant="default" sx={{ bgcolor: 'success.main' }}>
          Published
        </Badge>
      );
    case "closed":
      return <Badge variant="secondary">Closed</Badge>;
    case "archived":
      return <Badge variant="secondary">Archived</Badge>;
    default:
      return <Badge variant="outline">{status}</Badge>;
  }
}

interface AssignmentCardProps {
  assignment: Assignment;
  onPublish: (id: string) => void;
  onClose: (id: string) => void;
  onDelete: (id: string) => void;
}

export function AssignmentCard({ assignment, onPublish, onClose, onDelete }: AssignmentCardProps) {
  const navigate = useNavigate();

  return (
    <Card
      sx={{ transition: 'color 150ms, background-color 150ms', '&:hover': { bgcolor: 'action.hover' } }}
    >
      <CardContent sx={{ p: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 2 }}>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
              <DescriptionIcon sx={{ height: 16, width: 16, color: 'primary.main', flexShrink: 0 }} />
              <Box component="h3" sx={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {assignment.title}
              </Box>
              {getStatusBadge(assignment.status)}
            </Box>

            <Box sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 2, rowGap: 0.5, fontSize: '0.875rem', color: 'text.secondary' }}>
              <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <MenuBookIcon sx={{ height: 12, width: 12 }} />
                {assignment.course?.name}
              </Box>
              <span>{assignment.class_section?.name}</span>
              {assignment.due_date && (
                <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                  <CalendarTodayIcon sx={{ height: 12, width: 12 }} />
                  Due:{" "}
                  {format(new Date(assignment.due_date), "MMM d, yyyy")}
                </Box>
              )}
              {assignment.total_points !== undefined && <span>{assignment.total_points} points</span>}
            </Box>

            {assignment.submission_count !== undefined && (
              <Box sx={{ mt: 1, display: 'flex', alignItems: 'center', gap: 2, fontSize: '0.875rem' }}>
                <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                  <PeopleIcon sx={{ height: 12, width: 12 }} />
                  {assignment.submission_count} submissions
                </Box>
                <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                  <CheckCircleIcon sx={{ height: 12, width: 12, color: 'success.main' }} />
                  {assignment.graded_count} graded
                </Box>
              </Box>
            )}
          </Box>

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexShrink: 0 }}>
            <Button
              size="sm"
              variant="outline"
              onClick={() => { void navigate(
                  `/teacher/assignments/${assignment.id}/submissions`
                ); }
              }
            >
              <PeopleIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
              Submissions
            </Button>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="sm" variant="ghost" aria-label="More actions">
                  <MoreVertIcon sx={{ height: 16, width: 16 }} />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  onClick={() => { void navigate(`/teacher/assignments/${assignment.id}/submissions`); }
                  }
                >
                  <VisibilityIcon sx={{ height: 16, width: 16, mr: 1 }} />
                  View Details
                </DropdownMenuItem>
                {assignment.status === "draft" && (
                  <>
                    <DropdownMenuItem
                      onClick={() => { void navigate(
                          `/teacher/assignments/${assignment.id}/edit`
                        ); }
                      }
                    >
                      <EditIcon sx={{ height: 16, width: 16, mr: 1 }} />
                      Edit
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => onPublish(assignment.id)}
                    >
                      <SendIcon sx={{ height: 16, width: 16, mr: 1 }} />
                      Publish
                    </DropdownMenuItem>
                  </>
                )}
                {assignment.status === "published" && (
                  <DropdownMenuItem
                    onClick={() => onClose(assignment.id)}
                  >
                    <LockIcon sx={{ height: 16, width: 16, mr: 1 }} />
                    Close
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  sx={{ color: 'error.main' }}
                  onClick={() => onDelete(assignment.id)}
                >
                  <DeleteIcon sx={{ height: 16, width: 16, mr: 1 }} />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
}
