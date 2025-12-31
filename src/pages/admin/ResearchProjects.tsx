/**
 * Research Projects Management Page
 * Track theses, dissertations, and research projects for postgraduate students
 */

import { useState } from "react";
import ScienceIcon from "@mui/icons-material/Science";
import AddIcon from "@mui/icons-material/Add";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import PersonIcon from "@mui/icons-material/Person";
import SupervisorAccountIcon from "@mui/icons-material/SupervisorAccount";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import SearchIcon from "@mui/icons-material/Search";
import FilterListIcon from "@mui/icons-material/FilterList";
import DescriptionIcon from "@mui/icons-material/Description";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import PendingIcon from "@mui/icons-material/Pending";
import ArticleIcon from "@mui/icons-material/Article";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/shared/PageHeader";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface ResearchProject {
  id: string;
  title: string;
  abstract: string | null;
  research_type: string;
  status: string;
  proposal_date: string | null;
  submission_date: string | null;
  defense_date: string | null;
  approval_date: string | null;
  document_url: string | null;
  keywords: string[] | null;
  created_at: string;
  student_program_enrollment_id: string;
  supervisor_id: string;
  co_supervisor_id: string | null;
  student_program_enrollments?: {
    registration_number: string;
    students?: {
      profiles?: {
        full_name: string;
      };
    };
    programs?: {
      program_name: string;
    };
  };
  supervisor?: {
    profiles?: {
      full_name: string;
    };
  };
  co_supervisor?: {
    profiles?: {
      full_name: string;
    };
  };
}

interface Staff {
  id: string;
  profiles?: {
    full_name: string;
  };
}

interface Enrollment {
  id: string;
  registration_number: string;
  students?: {
    profiles?: {
      full_name: string;
    };
  };
  programs?: {
    program_name: string;
  };
}

const researchTypes = [
  { value: "thesis", label: "Thesis" },
  { value: "dissertation", label: "Dissertation" },
  { value: "project", label: "Research Project" },
  { value: "capstone", label: "Capstone" },
];

const statusOptions = [
  { value: "proposal", label: "Proposal", color: "secondary" },
  { value: "ongoing", label: "Ongoing", color: "default" },
  { value: "submitted", label: "Submitted", color: "outline" },
  { value: "under_review", label: "Under Review", color: "outline" },
  { value: "corrections", label: "Corrections", color: "destructive" },
  { value: "approved", label: "Approved", color: "default" },
  { value: "published", label: "Published", color: "default" },
];

const ResearchProjects = () => {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedProject, setSelectedProject] = useState<ResearchProject | null>(null);
  const [formData, setFormData] = useState({
    title: "",
    abstract: "",
    research_type: "",
    student_program_enrollment_id: "",
    supervisor_id: "",
    co_supervisor_id: "",
    status: "proposal",
    proposal_date: "",
    keywords: "",
  });

  // Fetch research projects
  const { data: projects, isLoading } = useQuery({
    queryKey: ["research-projects", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];

      const { data, error } = await supabase
        .from("research_projects")
        .select(`
          *,
          student_program_enrollments(
            registration_number,
            students(profiles(full_name)),
            programs(program_name)
          ),
          supervisor:staff!research_projects_supervisor_id_fkey(profiles(full_name)),
          co_supervisor:staff!research_projects_co_supervisor_id_fkey(profiles(full_name))
        `)
        .eq("tenant_id", profile.tenant_id)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as ResearchProject[];
    },
    enabled: !!profile?.tenant_id,
  });

  // Fetch staff for supervisor dropdown
  const { data: staffList } = useQuery({
    queryKey: ["staff-supervisors", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];

      const { data, error } = await supabase
        .from("staff")
        .select("id, profiles(full_name)")
        .eq("tenant_id", profile.tenant_id)
        .eq("is_active", true);

      if (error) throw error;
      return data as Staff[];
    },
    enabled: !!profile?.tenant_id,
  });

  // Fetch enrollments for student dropdown
  const { data: enrollments } = useQuery({
    queryKey: ["program-enrollments-dropdown", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];

      const { data, error } = await supabase
        .from("student_program_enrollments")
        .select(`
          id,
          registration_number,
          students(profiles(full_name)),
          programs(program_name)
        `)
        .eq("tenant_id", profile.tenant_id)
        .eq("status", "active");

      if (error) throw error;
      return data as Enrollment[];
    },
    enabled: !!profile?.tenant_id,
  });

  // Save mutation
  const saveMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      if (!profile?.tenant_id) throw new Error("Missing context");

      const projectData = {
        tenant_id: profile.tenant_id,
        title: data.title,
        abstract: data.abstract || null,
        research_type: data.research_type,
        student_program_enrollment_id: data.student_program_enrollment_id,
        supervisor_id: data.supervisor_id,
        co_supervisor_id: data.co_supervisor_id || null,
        status: data.status,
        proposal_date: data.proposal_date || null,
        keywords: data.keywords ? data.keywords.split(",").map((k) => k.trim()) : null,
      };

      if (selectedProject) {
        const { error } = await supabase
          .from("research_projects")
          .update(projectData)
          .eq("id", selectedProject.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("research_projects").insert(projectData);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["research-projects"] });
      toast.success(selectedProject ? "Project updated" : "Project created");
      setDialogOpen(false);
      resetForm();
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("research_projects").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["research-projects"] });
      toast.success("Project deleted");
      setDeleteDialogOpen(false);
      setSelectedProject(null);
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });

  const resetForm = () => {
    setFormData({
      title: "",
      abstract: "",
      research_type: "",
      student_program_enrollment_id: "",
      supervisor_id: "",
      co_supervisor_id: "",
      status: "proposal",
      proposal_date: "",
      keywords: "",
    });
    setSelectedProject(null);
  };

  const openEditDialog = (project: ResearchProject) => {
    setSelectedProject(project);
    setFormData({
      title: project.title,
      abstract: project.abstract || "",
      research_type: project.research_type,
      student_program_enrollment_id: project.student_program_enrollment_id,
      supervisor_id: project.supervisor_id,
      co_supervisor_id: project.co_supervisor_id || "",
      status: project.status,
      proposal_date: project.proposal_date || "",
      keywords: project.keywords?.join(", ") || "",
    });
    setDialogOpen(true);
  };

  const filteredProjects = projects?.filter((project) => {
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      if (!project.title.toLowerCase().includes(query)) {
        return false;
      }
    }
    if (statusFilter !== "all" && project.status !== statusFilter) {
      return false;
    }
    if (typeFilter !== "all" && project.research_type !== typeFilter) {
      return false;
    }
    return true;
  });

  const getStatusBadge = (status: string) => {
    const statusConfig = statusOptions.find((s) => s.value === status);
    return (
      <Badge variant={statusConfig?.color as "default" | "secondary" | "destructive" | "outline"}>
        {statusConfig?.label || status}
      </Badge>
    );
  };

  // Stats
  const stats = {
    total: projects?.length || 0,
    ongoing: projects?.filter((p) => p.status === "ongoing").length || 0,
    completed: projects?.filter((p) => ["approved", "published"].includes(p.status)).length || 0,
    underReview: projects?.filter((p) => p.status === "under_review").length || 0,
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        <div className="grid gap-4 grid-cols-2 md:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
        <Skeleton className="h-96" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <PageHeader
          title="Research Projects"
          description="Manage theses, dissertations, and research projects"
        />
        <Button onClick={() => { resetForm(); setDialogOpen(true); }}>
          <AddIcon className="mr-2 h-4 w-4" />
          Add Project
        </Button>
      </div>

      {/* Stats */}
      <div className="grid gap-4 grid-cols-2 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-2">
              <ScienceIcon className="h-4 w-4" />
              Total Projects
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{stats.total}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-2">
              <PendingIcon className="h-4 w-4 text-primary" />
              Ongoing
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-primary">{stats.ongoing}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-2">
              <ArticleIcon className="h-4 w-4 text-warning" />
              Under Review
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-warning">{stats.underReview}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-2">
              <CheckCircleIcon className="h-4 w-4 text-success" />
              Completed
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-success">{stats.completed}</p>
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
                placeholder="Search projects..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full md:w-[180px]">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                {statusOptions.map((status) => (
                  <SelectItem key={status.value} value={status.value}>
                    {status.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger className="w-full md:w-[180px]">
                <SelectValue placeholder="Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                {researchTypes.map((type) => (
                  <SelectItem key={type.value} value={type.value}>
                    {type.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Projects Table */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ScienceIcon className="h-5 w-5" />
            Research Projects
          </CardTitle>
          <CardDescription>
            {filteredProjects?.length || 0} project(s) found
          </CardDescription>
        </CardHeader>
        <CardContent>
          {filteredProjects && filteredProjects.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Title</TableHead>
                  <TableHead>Student</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Supervisor</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredProjects.map((project) => (
                  <TableRow key={project.id}>
                    <TableCell>
                      <div className="max-w-xs">
                        <p className="font-medium truncate">{project.title}</p>
                        {project.proposal_date && (
                          <p className="text-xs text-muted-foreground flex items-center gap-1">
                            <CalendarTodayIcon className="h-3 w-3" />
                            Started: {format(new Date(project.proposal_date), "MMM yyyy")}
                          </p>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <PersonIcon className="h-4 w-4 text-muted-foreground" />
                        <span>
                          {project.student_program_enrollments?.students?.profiles?.full_name ||
                            project.student_program_enrollments?.registration_number}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">
                        {researchTypes.find((t) => t.value === project.research_type)?.label ||
                          project.research_type}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <SupervisorAccountIcon className="h-4 w-4 text-muted-foreground" />
                        <span>{project.supervisor?.profiles?.full_name || "N/A"}</span>
                      </div>
                    </TableCell>
                    <TableCell>{getStatusBadge(project.status)}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => openEditDialog(project)}
                        >
                          <EditIcon className="h-4 w-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-destructive hover:text-destructive"
                          onClick={() => {
                            setSelectedProject(project);
                            setDeleteDialogOpen(true);
                          }}
                        >
                          <DeleteIcon className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <div className="text-center py-12 text-muted-foreground">
              <ScienceIcon className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No research projects found</p>
              <Button
                variant="outline"
                className="mt-4"
                onClick={() => { resetForm(); setDialogOpen(true); }}
              >
                <AddIcon className="mr-2 h-4 w-4" />
                Add Your First Project
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {selectedProject ? "Edit Research Project" : "Add Research Project"}
            </DialogTitle>
            <DialogDescription>
              {selectedProject
                ? "Update the project details"
                : "Add a new research project"}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="title">Title *</Label>
              <Input
                id="title"
                placeholder="Research project title"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="research_type">Type *</Label>
                <Select
                  value={formData.research_type}
                  onValueChange={(value) => setFormData({ ...formData, research_type: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select type" />
                  </SelectTrigger>
                  <SelectContent>
                    {researchTypes.map((type) => (
                      <SelectItem key={type.value} value={type.value}>
                        {type.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="status">Status</Label>
                <Select
                  value={formData.status}
                  onValueChange={(value) => setFormData({ ...formData, status: value })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {statusOptions.map((status) => (
                      <SelectItem key={status.value} value={status.value}>
                        {status.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="student">Student *</Label>
              <Select
                value={formData.student_program_enrollment_id}
                onValueChange={(value) =>
                  setFormData({ ...formData, student_program_enrollment_id: value })
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select student" />
                </SelectTrigger>
                <SelectContent>
                  {enrollments?.map((enrollment) => (
                    <SelectItem key={enrollment.id} value={enrollment.id}>
                      {enrollment.students?.profiles?.full_name || enrollment.registration_number} —{" "}
                      {enrollment.programs?.program_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="supervisor">Supervisor *</Label>
                <Select
                  value={formData.supervisor_id}
                  onValueChange={(value) => setFormData({ ...formData, supervisor_id: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select supervisor" />
                  </SelectTrigger>
                  <SelectContent>
                    {staffList?.map((staff) => (
                      <SelectItem key={staff.id} value={staff.id}>
                        {staff.profiles?.full_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="co_supervisor">Co-Supervisor</Label>
                <Select
                  value={formData.co_supervisor_id}
                  onValueChange={(value) => setFormData({ ...formData, co_supervisor_id: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Optional" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">None</SelectItem>
                    {staffList?.map((staff) => (
                      <SelectItem key={staff.id} value={staff.id}>
                        {staff.profiles?.full_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="proposal_date">Proposal Date</Label>
                <Input
                  id="proposal_date"
                  type="date"
                  value={formData.proposal_date}
                  onChange={(e) => setFormData({ ...formData, proposal_date: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="keywords">Keywords</Label>
                <Input
                  id="keywords"
                  placeholder="AI, Machine Learning, ..."
                  value={formData.keywords}
                  onChange={(e) => setFormData({ ...formData, keywords: e.target.value })}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="abstract">Abstract</Label>
              <Textarea
                id="abstract"
                placeholder="Research abstract..."
                value={formData.abstract}
                onChange={(e) => setFormData({ ...formData, abstract: e.target.value })}
                rows={4}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => saveMutation.mutate(formData)}
              disabled={
                !formData.title ||
                !formData.research_type ||
                !formData.student_program_enrollment_id ||
                !formData.supervisor_id ||
                saveMutation.isPending
              }
            >
              {saveMutation.isPending
                ? "Saving..."
                : selectedProject
                ? "Update"
                : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Research Project</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this research project? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => selectedProject && deleteMutation.mutate(selectedProject.id)}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default ResearchProjects;
