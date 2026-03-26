/**
 * Teacher Assessments Page
 * Create and manage assessments for courses
 */

import { useState, useMemo } from "react";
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
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/shared/PageHeader";
import { useAuth } from "@/contexts/AuthContext";
import { format } from "date-fns";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import {
  useStaffRecord,
  useTeacherClassSubjects,
  useTeacherClassesFromTimetable,
  useCurrentTerm,
} from "@/hooks/useTeacher";
import {
  useAssessmentsForManager,
  useCreateAssessment,
  useDeleteAssessment,
} from "@/hooks/useAssessmentsManager";

interface Assessment {
  id: string;
  name?: string;
  title?: string;
  assessment_type?: string;
  type?: string;
  total_marks?: number;
  max_marks?: number;
  date?: string;
  due_date?: string;
  status?: string;
  is_published?: boolean;
  workflow_status?: string;
  released_at?: string;
  course_id?: string;
  subject_id?: string;
  class_id?: string;
  term_id?: string;
  created_at: string;
  subjects?: { id: string; name: string; code: string } | null;
  courses?: { id: string; name: string; code: string } | null;
  classes?: { id: string; name: string } | null;
  terms?: { id: string; name: string } | null;
  _count?: { grades: number };
}

interface Course {
  id: string;
  name: string;
  code: string;
}

interface ClassSection {
  id: string;
  name: string;
}

const TeacherAssessments = () => {
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [createDialogOpen, setCreateDialogOpen] = useState(false);

  // Form state
  const [formData, setFormData] = useState({
    name: "",
    assessment_type: "classwork",
    total_marks: 100,
    date: format(new Date(), "yyyy-MM-dd"),
    course_id: "",
    class_id: "",
  });

  // Use hooks instead of direct Supabase calls
  const { data: staffRecord } = useStaffRecord(user?.id, profile?.tenant_id);
  const { data: teacherCourses, isLoading: coursesLoading } = useTeacherClassSubjects(
    staffRecord?.id,
    profile?.tenant_id
  );
  const { data: teacherClasses, isLoading: classesLoading } = useTeacherClassesFromTimetable(
    staffRecord?.id,
    profile?.tenant_id
  );
  const { data: currentTerm } = useCurrentTerm(profile?.tenant_id);
  const { data: assessments, isLoading: assessmentsLoading } = useAssessmentsForManager();

  // Mutations using existing hooks
  const createMutation = useCreateAssessment(resetForm, () => setCreateDialogOpen(false));
  const deleteMutation = useDeleteAssessment();

  function resetForm() {
    setFormData({
      name: "",
      assessment_type: "classwork",
      total_marks: 100,
      date: format(new Date(), "yyyy-MM-dd"),
      course_id: "",
      class_id: "",
    });
  }

  const handleCreate = async () => {
    if (!formData.name || !formData.course_id || !formData.class_id) {
      toast.error("Please fill in all required fields");
      return;
    }

    createMutation.mutate({
      title: formData.name,
      type: formData.assessment_type,
      max_marks: formData.total_marks,
      due_date: formData.date,
      subject_id: formData.course_id,
      class_id: formData.class_id,
      term_id: currentTerm?.id,
      is_published: false,
    });
  };

  // Filter assessments
  const filteredAssessments = useMemo(() => {
    if (!assessments) return [];

    return (assessments as Assessment[]).filter((assessment) => {
      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        const nameMatch = (assessment.name || assessment.title || "").toLowerCase().includes(query);
        const courseMatch = (assessment.subjects?.name || assessment.courses?.name || "").toLowerCase().includes(query);
        if (!nameMatch && !courseMatch) return false;
      }

      if (statusFilter !== "all") {
        const status = assessment.is_published ? "published" : "draft";
        if (statusFilter !== status) return false;
      }

      return true;
    });
  }, [assessments, searchQuery, statusFilter]);

  const getStatusBadge = (assessment: Assessment) => {
    if (assessment.is_published) {
      return <Badge variant="default"><CheckCircleIcon sx={{ height: 12, width: 12, mr: 0.5 }} />Published</Badge>;
    }
    return <Badge variant="secondary">Draft</Badge>;
  };

  const isLoading = coursesLoading || classesLoading || assessmentsLoading;

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Skeleton sx={{ height: 32, width: 256 }} />
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Skeleton sx={{ height: 96 }} />
          <Skeleton sx={{ height: 96 }} />
        </Box>
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <PageHeader
          title="Assessments"
          description="Create and manage assessments for your courses"
        />
        <Button onClick={() => setCreateDialogOpen(true)}>
          <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
          Create Assessment
        </Button>
      </Box>

      {/* Statistics */}
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: 'repeat(4, 1fr)' } }}>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle className="text-sm text-muted-foreground" sx={{ fontWeight: 500 }}>
              Total Assessments
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{assessments?.length || 0}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle className="text-sm text-muted-foreground" sx={{ fontWeight: 500 }}>
              Draft
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
              {(assessments as Assessment[] | undefined)?.filter((a) => !a.is_published).length || 0}
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle className="text-sm text-muted-foreground" sx={{ fontWeight: 500 }}>
              Published
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
              {(assessments as Assessment[] | undefined)?.filter((a) => a.is_published).length || 0}
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle className="text-sm text-muted-foreground" sx={{ fontWeight: 500 }}>
              Courses
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{(teacherCourses as Course[] | undefined)?.length || 0}</Box>
          </CardContent>
        </Card>
      </Box>

      {/* Search and Filter */}
      <Card>
        <CardContent sx={{ pt: 3 }}>
          <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, gap: 2 }}>
            <Box sx={{ position: 'relative', flex: 1 }}>
              <SearchIcon sx={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', height: 16, width: 16, color: "text.secondary" }} />
              <Input
                placeholder="Search assessments..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                sx={{ pl: '40px' }}
              />
            </Box>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="md:w-[150px]" sx={{ width: '100%' }}>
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
                      <Badge variant="outline" className="text-xs">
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
                        {format(new Date(assessment.due_date || assessment.date || assessment.created_at), "MMM d, yyyy")}
                      </Box>
                      <Box component="span">Max: {assessment.max_marks || assessment.total_marks} marks</Box>
                    </Box>
                  </Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => navigate(`/grade-entry?assessment=${assessment.id}`)}
                    >
                      <BarChartIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                      Grade
                    </Button>
                    {!assessment.is_published && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-destructive hover:text-destructive"
                        onClick={() => deleteMutation.mutate(assessment.id)}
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
                onClick={() => setCreateDialogOpen(true)}
              >
                <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
                Create Your First Assessment
              </Button>
            </Box>
          )}
        </CardContent>
      </Card>

      {/* Create Assessment Dialog */}
      <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Create Assessment</DialogTitle>
            <DialogDescription>
              Create a new assessment for your students
            </DialogDescription>
          </DialogHeader>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, py: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="name">Assessment Name *</Label>
              <Input
                id="name"
                placeholder="e.g., Mid-term Exam"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              />
            </Box>

            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="type">Type</Label>
                <Select
                  value={formData.assessment_type}
                  onValueChange={(v) => setFormData({ ...formData, assessment_type: v })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="classwork">Classwork</SelectItem>
                    <SelectItem value="homework">Homework</SelectItem>
                    <SelectItem value="quiz">Quiz</SelectItem>
                    <SelectItem value="test">Test</SelectItem>
                    <SelectItem value="exam">Exam</SelectItem>
                    <SelectItem value="project">Project</SelectItem>
                  </SelectContent>
                </Select>
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="marks">Total Marks</Label>
                <Input
                  id="marks"
                  type="number"
                  value={formData.total_marks}
                  onChange={(e) => setFormData({ ...formData, total_marks: Number(e.target.value) })}
                />
              </Box>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="date">Date</Label>
              <Input
                id="date"
                type="date"
                value={formData.date}
                onChange={(e) => setFormData({ ...formData, date: e.target.value })}
              />
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="course">Course *</Label>
              <Select
                value={formData.course_id}
                onValueChange={(v) => setFormData({ ...formData, course_id: v })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select a course" />
                </SelectTrigger>
                <SelectContent>
                  {(teacherCourses as Course[] | undefined)?.map((course) => (
                    <SelectItem key={course.id} value={course.id}>
                      {course.name} ({course.code})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="class">Class *</Label>
              <Select
                value={formData.class_id}
                onValueChange={(v) => setFormData({ ...formData, class_id: v })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select a class" />
                </SelectTrigger>
                <SelectContent>
                  {(teacherClasses as ClassSection[] | undefined)?.map((cls) => (
                    <SelectItem key={cls.id} value={cls.id}>
                      {cls.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>
          </Box>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreate} disabled={createMutation.isPending}>
              {createMutation.isPending ? "Creating..." : "Create Assessment"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Box>
  );
};

export default TeacherAssessments;
