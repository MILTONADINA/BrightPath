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
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/shared/PageHeader";
import { ErrorState } from "@/components/shared/ErrorState";
import { ResearchProjectStats } from "./ResearchProjectStats";
import {
  useResearchProjects,
  useStaffSupervisors,
  useProgramEnrollments,
  useSaveResearchProject,
  useDeleteResearchProject,
  type ResearchProject,
} from "@/hooks/useResearchProjects";
import { formatDbDate } from "@/lib/db-calendar-date";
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
  ResearchProjectDialog,
  DeleteResearchProjectDialog,
} from "@/components/admin/ResearchProjectDialog";
import {
  INITIAL_FORM_DATA,
  type ResearchProjectFormData,
} from "@/components/admin/ResearchProjectDialog.types";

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
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedProject, setSelectedProject] = useState<ResearchProject | null>(null);
  const [formData, setFormData] = useState<ResearchProjectFormData>(INITIAL_FORM_DATA);

  const { data: projects, isLoading, error: projectsError, refetch: refetchProjects } = useResearchProjects();
  const { data: staffList, isLoading: staffLoading, error: staffError, refetch: refetchStaff } = useStaffSupervisors();
  const { data: enrollments, isLoading: enrollmentsLoading, error: enrollmentsError, refetch: refetchEnrollments } = useProgramEnrollments();
  const saveMutation = useSaveResearchProject(!!selectedProject);
  const deleteMutation = useDeleteResearchProject();

  const resetForm = () => {
    setFormData(INITIAL_FORM_DATA);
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
      if (!project.title.toLowerCase().includes(query)) return false;
    }
    if (statusFilter !== "all" && project.status !== statusFilter) return false;
    if (typeFilter !== "all" && project.research_type !== typeFilter) return false;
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

  const stats = {
    total: projects?.length || 0,
    ongoing: projects?.filter((p) => p.status === "ongoing").length || 0,
    completed: projects?.filter((p) => ["approved", "published"].includes(p.status)).length || 0,
    underReview: projects?.filter((p) => p.status === "under_review").length || 0,
  };

  if (isLoading || staffLoading || enrollmentsLoading) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Skeleton sx={{ height: 40, width: 256 }} />
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, 1fr)' } }}>
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} sx={{ height: 96 }} />
          ))}
        </Box>
        <Skeleton sx={{ height: 384 }} />
      </Box>
    );
  }

  // INV-TRUTH-001: project, staff, and enrollment outages are not empty KPIs, tables, or form selectors.
  const readError = projectsError ?? staffError ?? enrollmentsError;
  if (readError) return <ErrorState error={readError} retry={() => { void Promise.all([refetchProjects(), refetchStaff(), refetchEnrollments()]); }} />;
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

      <ResearchProjectStats
        stats={stats}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        statusFilter={statusFilter}
        setStatusFilter={setStatusFilter}
        typeFilter={typeFilter}
        setTypeFilter={setTypeFilter}
      />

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
                            Started: {formatDbDate(project.proposal_date, "MMM yyyy")}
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
                          aria-label={`Edit ${project.title}`}
                          onClick={() => openEditDialog(project)}
                        >
                          <EditIcon sx={{ height: 16, width: 16 }} />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          aria-label={`Delete ${project.title}`}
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
      <ResearchProjectDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        formData={formData}
        setFormData={setFormData}
        isEditing={!!selectedProject}
        onSave={(data) =>
          saveMutation.mutate(
            { data, existingId: selectedProject?.id },
            { onSuccess: () => { setDialogOpen(false); resetForm(); } }
          )
        }
        isSaving={saveMutation.isPending}
        staffList={staffList}
        enrollments={enrollments}
      />

      {/* Delete Confirmation */}
      <DeleteResearchProjectDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        onConfirm={() => selectedProject && deleteMutation.mutate(selectedProject.id)}
      />
    </Box>
  );
};

export default ResearchProjects;
