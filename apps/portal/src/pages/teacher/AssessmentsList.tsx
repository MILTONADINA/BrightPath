/**
 * Assessments list with search/filter for Teacher Assessments page
 */

import Box from "@mui/material/Box";
import AddIcon from "@mui/icons-material/Add";
import BarChartIcon from "@mui/icons-material/BarChart";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DeleteIcon from "@mui/icons-material/Delete";
import DescriptionIcon from "@mui/icons-material/Description";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PeopleIcon from "@mui/icons-material/People";
import SearchIcon from "@mui/icons-material/Search";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { format } from "date-fns";
import { formatDbDate } from "@/lib/db-calendar-date";

export interface Assessment {
  id: string;
  name?: string;
  title?: string;
  assessment_type?: string;
  type?: string;
  total_marks?: number;
  max_marks?: number;
  date?: string;
  due_date?: string | null;
  status?: string;
  is_published?: boolean;
  workflow_status?: string;
  released_at?: string;
  course_id?: string;
  subject_id?: string;
  class_id?: string;
  term_id?: string | null;
  created_at?: string;
  subjects?: { id: string; name: string; code: string } | null;
  courses?: { id: string; name: string; code: string } | null;
  classes?: { id: string; name: string } | null;
  terms?: { id?: string; name: string } | null;
  _count?: { grades: number };
}

interface AssessmentsListProps {
  filteredAssessments: Assessment[];
  searchQuery: string;
  onSearchChange: (query: string) => void;
  statusFilter: string;
  onStatusFilterChange: (status: string) => void;
  onDelete: (id: string) => void;
  onCreateClick: () => void;
}

function getStatusBadge(assessment: Assessment) {
  if (assessment.is_published) {
    return <Badge variant="default"><CheckCircleIcon sx={{ height: 12, width: 12, mr: 0.5 }} />Published</Badge>;
  }
  return <Badge variant="secondary">Draft</Badge>;
}

export function AssessmentsList({
  filteredAssessments,
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  onDelete,
  onCreateClick,
}: AssessmentsListProps) {
  const navigate = useNavigate();

  return (
    <>
      {/* Search and Filter */}
      <Card>
        <CardContent sx={{ pt: 3 }}>
          <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, gap: 2 }}>
            <Box sx={{ position: 'relative', flex: 1 }}>
              <SearchIcon sx={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', height: 16, width: 16, color: "text.secondary" }} />
              <Input
                placeholder="Search assessments..."
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                sx={{ pl: '40px' }}
              />
            </Box>
            <Select value={statusFilter} onValueChange={onStatusFilterChange}>
              <SelectTrigger sx={{ width: { xs: '100%', md: 150 } }}>
                <SelectValue placeholder="All Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="draft">Draft</SelectItem>
                <SelectItem value="published">Published</SelectItem>
              </SelectContent>
            </Select>
          </Box>
        </CardContent>
      </Card>

      {/* Assessments List */}
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <DescriptionIcon sx={{ height: 20, width: 20 }} />
            My Assessments
          </CardTitle>
          <CardDescription>
            {filteredAssessments.length} assessment{filteredAssessments.length !== 1 ? "s" : ""}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {filteredAssessments.length > 0 ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              {filteredAssessments.map((assessment) => (
                <Box
                  key={assessment.id}
                  sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: 2, '&:hover': { bgcolor: 'action.hover' }, transition: 'background-color 0.2s' }}
                >
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
                      <Box component="h3" sx={{ fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{assessment.title || assessment.name}</Box>
                      {getStatusBadge(assessment)}
                      <Badge variant="outline">
                        {assessment.type || assessment.assessment_type}
                      </Badge>
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, fontSize: '0.875rem', color: 'text.secondary' }}>
                      <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                        <MenuBookIcon sx={{ height: 12, width: 12 }} />
                        {assessment.subjects?.name || assessment.courses?.name} ({assessment.subjects?.code || assessment.courses?.code})
                      </Box>
                      <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                        <PeopleIcon sx={{ height: 12, width: 12 }} />
                        {assessment.classes?.name}
                      </Box>
                      <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                        <CalendarTodayIcon sx={{ height: 12, width: 12 }} />
                        {assessment.due_date || assessment.date
                          ? formatDbDate(assessment.due_date || assessment.date, "MMM d, yyyy")
                          : assessment.created_at
                            ? format(new Date(assessment.created_at), "MMM d, yyyy")
                            : "—"}
                      </Box>
                      <Box component="span">Max: {assessment.max_marks || assessment.total_marks} marks</Box>
                    </Box>
                  </Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => { void navigate(`/teacher/grade-entry?assessment=${assessment.id}`); }}
                    >
                      <BarChartIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                      Grade
                    </Button>
                    {!assessment.is_published && (
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label="Delete"
                        sx={{ color: 'error.main', '&:hover': { color: 'error.main' } }}
                        onClick={() => onDelete(assessment.id)}
                      >
                        <DeleteIcon sx={{ height: 16, width: 16 }} />
                      </Button>
                    )}
                  </Box>
                </Box>
              ))}
            </Box>
          ) : (
            <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
              <DescriptionIcon sx={{ height: 48, width: 48, mx: "auto", mb: 2, opacity: 0.5 }} />
              <Box component="p">
                {searchQuery || statusFilter !== "all"
                  ? "No assessments match your search"
                  : "No assessments created yet"}
              </Box>
              <Button
                variant="outline"
                sx={{ mt: 2 }}
                onClick={onCreateClick}
              >
                <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
                Create Your First Assessment
              </Button>
            </Box>
          )}
        </CardContent>
      </Card>
    </>
  );
}
