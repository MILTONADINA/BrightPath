/**
 * Teacher Assessments Page
 * Create and manage assessments for courses
 */

import { useState, useMemo } from "react";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import AddIcon from "@mui/icons-material/Add";
import BarChartIcon from "@mui/icons-material/BarChart";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DeleteIcon from "@mui/icons-material/Delete";
import DescriptionIcon from "@mui/icons-material/Description";
import EditIcon from "@mui/icons-material/Edit";
import ErrorIcon from "@mui/icons-material/Error";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PeopleIcon from "@mui/icons-material/People";
import SearchIcon from "@mui/icons-material/Search";
import { useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PageHeader } from "@/components/shared/PageHeader";
import { useAuth } from "@/contexts/AuthContext";
import { backendApi } from "@/lib/backend-api";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";

interface Assessment {
  id: string;
  name: string;
  assessment_type: string;
  total_marks: number;
  date: string;
  status: string;
  workflow_status: string;
  released_at?: string;
  course_id: string;
  class_id: string;
  term_id?: string;
  created_at: string;
  subjects?: { id: string; name: string; code: string } | null;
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
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [isCreating, setIsCreating] = useState(false);

  // Form state
  const [formData, setFormData] = useState({
    name: "",
    assessment_type: "classwork",
    total_marks: 100,
    date: format(new Date(), "yyyy-MM-dd"),
    course_id: "",
    class_id: "",
  });

  // Get teacher's subjects and classes via timetable_entries
  const { data: teacherData, isLoading: dataLoading } = useQuery({
    queryKey: ["teacher-classes-subjects", user?.id, profile?.tenant_id],
    queryFn: async () => {
      if (!user?.id || !profile?.tenant_id) return { courses: [], classes: [] };

      // First get staff record for this user
      const { data: staffRecord, error: staffError } = await supabase
        .from("staff")
        .select("id")
        .eq("user_id", user.id)
        .maybeSingle();

      if (staffError || !staffRecord) {
        console.warn("No staff record found for user");
        return { courses: [], classes: [] };
      }

      const { data: entries, error } = await supabase
        .from("timetable_entries")
        .select(`
          subject_id,
          class_id,
          subjects(id, name, code),
          classes(id, name)
        `)
        .eq("teacher_id", staffRecord.id);

      if (error) throw error;

      type EntryWithData = {
        subjects?: Course | null;
        classes?: ClassSection | null;
      };

      const coursesMap = new Map<string, Course>();
      const classesMap = new Map<string, ClassSection>();

      (entries as EntryWithData[] | null)?.forEach((entry) => {
        if (entry.subjects) coursesMap.set(entry.subjects.id, entry.subjects);
        if (entry.classes) classesMap.set(entry.classes.id, entry.classes);
      });

      return {
        courses: Array.from(coursesMap.values()),
        classes: Array.from(classesMap.values()),
      };
    },
    enabled: !!user?.id && !!profile?.tenant_id,
  });


  // Get current term
  const { data: currentTerm } = useQuery({
    queryKey: ["current-term", profile?.school_id],
    queryFn: async () => {
      if (!profile?.school_id) return null;
      const { data } = await supabase
        .from("terms")
        .select("id, name")
        .eq("school_id", profile.school_id)
        .eq("is_current", true)
        .single();
      return data;
    },
    enabled: !!profile?.school_id,
  });

  // Get assessments
  const { data: assessments, isLoading: assessmentsLoading } = useQuery({
    queryKey: ["teacher-assessments", user?.id, profile?.tenant_id],
    queryFn: async () => {
      if (!user?.id || !profile?.tenant_id) return [];

      const { data, error } = await supabase
        .from("assessments")
        .select(`
          id,
          name,
          type,
          max_marks,
          due_date,
          is_published,
          term_id,
          created_at,
          subjects:subject_id(id, name, code),
          classes:class_id(id, name),
          terms(id, name)
        `)
        .eq("tenant_id", profile.tenant_id)
        .order("due_date", { ascending: false });

      if (error) throw error;
      return (data || []) as Assessment[];
    },
    enabled: !!user?.id && !!profile?.tenant_id,
  });

  // Create assessment mutation
  const createAssessment = useMutation({
    mutationFn: async (data: typeof formData) => {
      if (!user?.id || !profile?.tenant_id || !profile?.school_id) {
        throw new Error("Missing required data");
      }

      const { error } = await supabase.from("assessments").insert({
        tenant_id: profile.tenant_id,
        name: data.name,
        type: data.assessment_type,
        max_marks: data.total_marks,
        due_date: data.date,
        term_id: currentTerm?.id,
        is_published: false
      });

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["teacher-assessments"] });
      toast.success("Assessment created successfully");
      setCreateDialogOpen(false);
      resetForm();
    },
    onError: (error: Error) => {
      toast.error(`Failed to create: ${error.message}`);
    },
  });

  // Delete assessment mutation
  const deleteAssessment = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("assessments")
        .delete()
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["teacher-assessments"] });
      toast.success("Assessment deleted");
    },
    onError: (error: Error) => {
      toast.error(`Failed to delete: ${error.message}`);
    },
  });

  const resetForm = () => {
    setFormData({
      name: "",
      assessment_type: "classwork",
      total_marks: 100,
      date: format(new Date(), "yyyy-MM-dd"),
      course_id: "",
      class_id: "",
    });
  };

  const handleCreate = async () => {
    if (!formData.name || !formData.course_id || !formData.class_id) {
      toast.error("Please fill in all required fields");
      return;
    }
    setIsCreating(true);
    try {
      await createAssessment.mutateAsync(formData);
    } finally {
      setIsCreating(false);
    }
  };

  // Filter assessments
  const filteredAssessments = useMemo(() => {
    if (!assessments) return [];

    return assessments.filter((assessment) => {
      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        const nameMatch = assessment.name.toLowerCase().includes(query);
        const courseMatch = assessment.courses?.name.toLowerCase().includes(query);
        if (!nameMatch && !courseMatch) return false;
      }

      if (statusFilter !== "all" && assessment.status !== statusFilter) {
        return false;
      }

      return true;
    });
  }, [assessments, searchQuery, statusFilter]);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "released":
        return <Badge variant="default"><CheckCircleIcon className="h-3 w-3 mr-1" />Released</Badge>;
      case "draft":
        return <Badge variant="secondary">Draft</Badge>;
      case "published":
        return <Badge variant="outline">Published</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const isLoading = dataLoading || assessmentsLoading;

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <div className="space-y-4">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <PageHeader
          title="Assessments"
          description="Create and manage assessments for your courses"
        />
        <Button onClick={() => setCreateDialogOpen(true)}>
          <AddIcon className="mr-2 h-4 w-4" />
          Create Assessment
        </Button>
      </div>

      {/* Statistics */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Assessments
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{assessments?.length || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Draft
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {assessments?.filter((a) => a.status === "draft").length || 0}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Published
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {assessments?.filter((a) => a.status === "published").length || 0}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Released
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {assessments?.filter((a) => a.status === "released").length || 0}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Search and Filter */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="relative flex-1">
              <SearchIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search assessments..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full md:w-[150px]">
                <SelectValue placeholder="All Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="draft">Draft</SelectItem>
                <SelectItem value="published">Published</SelectItem>
                <SelectItem value="released">Released</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Assessments List */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <DescriptionIcon className="h-5 w-5" />
            My Assessments
          </CardTitle>
          <CardDescription>
            {filteredAssessments.length} assessment{filteredAssessments.length !== 1 ? "s" : ""}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {filteredAssessments.length > 0 ? (
            <div className="space-y-3">
              {filteredAssessments.map((assessment) => (
                <div
                  key={assessment.id}
                  className="flex items-center justify-between p-4 border rounded-lg hover:bg-accent/50 transition-colors"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="font-medium truncate">{assessment.name}</h3>
                      {getStatusBadge(assessment.status)}
                      <Badge variant="outline" className="text-xs">
                        {assessment.assessment_type}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-4 text-sm text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <MenuBookIcon className="h-3 w-3" />
                        {assessment.courses?.name} ({assessment.courses?.code})
                      </span>
                      <span className="flex items-center gap-1">
                        <PeopleIcon className="h-3 w-3" />
                        {assessment.classes?.name}
                      </span>
                      <span className="flex items-center gap-1">
                        <CalendarTodayIcon className="h-3 w-3" />
                        {format(new Date(assessment.date), "MMM d, yyyy")}
                      </span>
                      <span>Max: {assessment.total_marks} marks</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => navigate(`/grade-entry?assessment=${assessment.id}`)}
                    >
                      <BarChartIcon className="h-4 w-4 mr-1" />
                      Grade
                    </Button>
                    {assessment.status === "draft" && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-destructive hover:text-destructive"
                        onClick={() => deleteAssessment.mutate(assessment.id)}
                      >
                        <DeleteIcon className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-12 text-muted-foreground">
              <DescriptionIcon className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>
                {searchQuery || statusFilter !== "all"
                  ? "No assessments match your search"
                  : "No assessments created yet"}
              </p>
              <Button
                variant="outline"
                className="mt-4"
                onClick={() => setCreateDialogOpen(true)}
              >
                <AddIcon className="mr-2 h-4 w-4" />
                Create Your First Assessment
              </Button>
            </div>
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
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="name">Assessment Name *</Label>
              <Input
                id="name"
                placeholder="e.g., Mid-term Exam"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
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
              </div>

              <div className="space-y-2">
                <Label htmlFor="marks">Total Marks</Label>
                <Input
                  id="marks"
                  type="number"
                  value={formData.total_marks}
                  onChange={(e) => setFormData({ ...formData, total_marks: Number(e.target.value) })}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="date">Date</Label>
              <Input
                id="date"
                type="date"
                value={formData.date}
                onChange={(e) => setFormData({ ...formData, date: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="course">Course *</Label>
              <Select
                value={formData.course_id}
                onValueChange={(v) => setFormData({ ...formData, course_id: v })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select a course" />
                </SelectTrigger>
                <SelectContent>
                  {teacherData?.courses.map((course) => (
                    <SelectItem key={course.id} value={course.id}>
                      {course.name} ({course.code})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="class">Class *</Label>
              <Select
                value={formData.class_id}
                onValueChange={(v) => setFormData({ ...formData, class_id: v })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select a class" />
                </SelectTrigger>
                <SelectContent>
                  {teacherData?.classes.map((cls) => (
                    <SelectItem key={cls.id} value={cls.id}>
                      {cls.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreate} disabled={isCreating}>
              {isCreating ? "Creating..." : "Create Assessment"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default TeacherAssessments;
