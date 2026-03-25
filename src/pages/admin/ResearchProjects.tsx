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
import {
  useResearchProjects,
  useStaffSupervisors,
  useProgramEnrollments,
  useSaveResearchProject,
  useDeleteResearchProject,
  type ResearchProject,
  type StaffSupervisor,
  type ProgramEnrollment,
  type ResearchProjectInput,
} from "@/hooks/useResearchProjects";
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
import Box from "@mui/material/Box";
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
  const [searchQuery, setSearchQuery] = useState("");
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

  // Fetch research projects using hook
  const { data: projects, isLoading } = useResearchProjects();

  // Fetch staff for supervisor dropdown using hook
  const { data: staffList } = useStaffSupervisors();

  // Fetch enrollments for student dropdown using hook
  const { data: enrollments } = useProgramEnrollments();

  // Save mutation using hook
  const saveMutation = useSaveResearchProject(!!selectedProject);

  // Delete mutation using hook
  const deleteMutation = useDeleteResearchProject();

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
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Skeleton sx={{ height: 40, width: 256 }} />
        <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2, gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} sx={{ height: 96 }} />
          ))}
        </Box>
        <Skeleton sx={{ height: 384 }} />
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <PageHeader
          title="Research Projects"
          description="Manage theses, dissertations, and research projects"
        />
        <Button onClick={() => { resetForm(); setDialogOpen(true); }}>
          <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
          Add Project
        </Button>
      </Box>

      {/* Stats */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2, gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardDescription sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <ScienceIcon sx={{ height: 16, width: 16 }} />
              Total Projects
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Box component="p" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>{stats.total}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardDescription sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <PendingIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
              Ongoing
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Box component="p" sx={{ fontSize: '1.875rem', fontWeight: 700, color: 'primary.main' }}>{stats.ongoing}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardDescription sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <ArticleIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
              Under Review
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Box component="p" sx={{ fontSize: '1.875rem', fontWeight: 700, color: 'warning.main' }}>{stats.underReview}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardDescription sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
              Completed
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Box component="p" sx={{ fontSize: '1.875rem', fontWeight: 700, color: 'success.main' }}>{stats.completed}</Box>
          </CardContent>
        </Card>
      </Box>

      {/* Search and Filter */}
      <Card>
        <CardContent sx={{ pt: 3 }}>
          <Box sx={{ flexDirection: { md: 'row' } ,  display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ position: 'relative', flex: 1 }}>
              <SearchIcon sx={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', height: 16, width: 16, color: 'text.secondary' }} />
              <Input
                placeholder="Search projects..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                sx={{ pl: 5 }}
              />
            </Box>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger sx={{ width: { md: '180px' } }}>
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
              <SelectTrigger sx={{ width: { md: '180px' } }}>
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
          </Box>
        </CardContent>
      </Card>

      {/* Projects Table */}
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <ScienceIcon sx={{ height: 20, width: 20 }} />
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
                  <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredProjects.map((project) => (
                  <TableRow key={project.id}>
                    <TableCell>
                      <Box sx={{ maxWidth: '20rem' }}>
                        <Box component="p" sx={{ fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{project.title}</Box>
                        {project.proposal_date && (
                          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', display: 'flex', alignItems: 'center', gap: 0.5 }}>
                            <CalendarTodayIcon sx={{ height: 12, width: 12 }} />
                            Started: {format(new Date(project.proposal_date), "MMM yyyy")}
                          </Box>
                        )}
                      </Box>
                    </TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                        <PersonIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                        <span>
                          {project.student_program_enrollments?.students?.profiles?.full_name ||
                            project.student_program_enrollments?.registration_number}
                        </span>
                      </Box>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">
                        {researchTypes.find((t) => t.value === project.research_type)?.label ||
                          project.research_type}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                        <SupervisorAccountIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                        <span>{project.supervisor?.profiles?.full_name || "N/A"}</span>
                      </Box>
                    </TableCell>
                    <TableCell>{getStatusBadge(project.status)}</TableCell>
                    <TableCell sx={{ textAlign: 'right' }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 1 }}>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => openEditDialog(project)}
                        >
                          <EditIcon sx={{ height: 16, width: 16 }} />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          sx={{ color: 'error.main', '&:hover': { color: 'error.dark' } }}
                          onClick={() => {
                            setSelectedProject(project);
                            setDeleteDialogOpen(true);
                          }}
                        >
                          <DeleteIcon sx={{ height: 16, width: 16 }} />
                        </Button>
                      </Box>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
              <ScienceIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
              <p>No research projects found</p>
              <Button
                variant="outline"
                sx={{ mt: 2 }}
                onClick={() => { resetForm(); setDialogOpen(true); }}
              >
                <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
                Add Your First Project
              </Button>
            </Box>
          )}
        </CardContent>
      </Card>

      {/* Create/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent sx={{ maxWidth: 'lg', maxHeight: '90vh', overflowY: 'auto' }}>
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
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, py: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="title">Title *</Label>
              <Input
                id="title"
                placeholder="Research project title"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              />
            </Box>

            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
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
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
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
              </Box>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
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
            </Box>

            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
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
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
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
              </Box>
            </Box>

            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="proposal_date">Proposal Date</Label>
                <Input
                  id="proposal_date"
                  type="date"
                  value={formData.proposal_date}
                  onChange={(e) => setFormData({ ...formData, proposal_date: e.target.value })}
                />
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="keywords">Keywords</Label>
                <Input
                  id="keywords"
                  placeholder="AI, Machine Learning, ..."
                  value={formData.keywords}
                  onChange={(e) => setFormData({ ...formData, keywords: e.target.value })}
                />
              </Box>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="abstract">Abstract</Label>
              <Textarea
                id="abstract"
                placeholder="Research abstract..."
                value={formData.abstract}
                onChange={(e) => setFormData({ ...formData, abstract: e.target.value })}
                rows={4}
              />
            </Box>
          </Box>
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
              sx={{ bgcolor: 'error.main', color: 'error.contrastText', '&:hover': { bgcolor: 'error.dark' } }}
              onClick={() => selectedProject && deleteMutation.mutate(selectedProject.id)}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Box>
  );
};

export default ResearchProjects;
