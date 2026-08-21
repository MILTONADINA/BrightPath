import { useState } from "react";
import AssignmentTurnedInIcon from "@mui/icons-material/AssignmentTurnedIn";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import DescriptionIcon from "@mui/icons-material/Description";
import DownloadIcon from "@mui/icons-material/Download";
import PeopleIcon from "@mui/icons-material/People";
import PersonAddIcon from "@mui/icons-material/PersonAdd";
import SchoolIcon from "@mui/icons-material/School";
import SearchIcon from "@mui/icons-material/Search";

import { useAuth } from "@/contexts/AuthContext";
import { useRegistrarStats, useRecentStudents, useTranscriptRequests, type Student, type TranscriptRequest } from "@/hooks/useUniversity";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { format } from "date-fns";

import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import { ErrorState } from "@/components/shared/ErrorState";

export default function RegistrarDashboard() {

  // `tenantId` is not a member of AuthContext — the destructure yielded
  // `undefined`, every `enabled: !!tenantId` query stayed disabled, and the
  // tiles rendered 0 with no spinner and no error. The context exposes
  // getCurrentTenantId().
  const { getCurrentTenantId } = useAuth();
  const tenantId = getCurrentTenantId() ?? undefined;
  const [activeTab, setActiveTab] = useState("students");
  const [searchTerm, setSearchTerm] = useState("");

  // Use hooks instead of inline queries
  const statsQuery = useRegistrarStats(tenantId);
  const studentsQuery = useRecentStudents(tenantId);
  const transcriptsQuery = useTranscriptRequests(tenantId);
  const { data: stats } = statsQuery;
  const { data: recentStudents } = studentsQuery;
  const { data: transcriptRequests } = transcriptsQuery;

  const statCards = [
    { label: "Total Students", value: stats?.totalStudents || 0, icon: PeopleIcon, color: "#2563eb" },
    { label: "Active Students", value: stats?.activeEnrollments || 0, icon: SchoolIcon, color: "#16a34a" },
    { label: "Pending Admissions", value: stats?.pendingApplications || 0, icon: PersonAddIcon, color: "#ea580c" },
    { label: "Transcript Requests", value: stats?.transcriptRequests || 0, icon: DescriptionIcon, color: "#9333ea" },
  ];

  const dashboardError = statsQuery.error || studentsQuery.error || transcriptsQuery.error;
  if (statsQuery.isLoading || studentsQuery.isLoading || transcriptsQuery.isLoading) {
    return <Box sx={{ display: "flex", justifyContent: "center", py: 10 }}><CircularProgress /></Box>;
  }
  if (dashboardError) {
    return <ErrorState error={dashboardError} title="Failed to load registrar dashboard" retry={() => {
      void Promise.all([statsQuery.refetch(), studentsQuery.refetch(), transcriptsQuery.refetch()]);
    }} />;
  }

  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2, p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Registrar Dashboard</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Student records, admissions, and academic administration
          </Box>
        </div>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="outline" disabled title="Export records coming soon" aria-label="Export records (coming soon)">
            <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Export Records
          </Button>
          <Button disabled title="New admission coming soon" aria-label="New admission (coming soon)">
            <PersonAddIcon sx={{ mr: 1, height: 16, width: 16 }} />
            New Admission
          </Button>
        </Box>
      </Box>

      {/* Stats Grid */}
      <Box sx={{ gridTemplateColumns: { lg: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        {statCards.map((stat) => (
          <Card key={stat.label}>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{stat.label}</CardTitle>
              <stat.icon sx={{ fontSize: 16, color: stat.color }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                {stat.value.toLocaleString()}
              </Box>
            </CardContent>
          </Card>
        ))}
      </Box>

      {/* Main Content */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="students">Student Records</TabsTrigger>
          <TabsTrigger value="admissions">Admissions</TabsTrigger>
          <TabsTrigger value="transcripts">Transcripts</TabsTrigger>
          <TabsTrigger value="graduation">Graduation</TabsTrigger>
        </TabsList>

        <TabsContent value="students" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {/* Search */}
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <SearchIcon sx={{ height: 20, width: 20 }} />
                Student Search
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Box sx={{ display: 'flex', gap: 2 }}>
                <Input
                  placeholder="Search by name or admission number..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  sx={{ maxWidth: 'md' }}
                />
                <Button variant="outline" disabled title="Advanced search coming soon" aria-label="Advanced search (coming soon)">Advanced Search</Button>
              </Box>
            </CardContent>
          </Card>

          {/* Student List */}
          <Card>
            <CardHeader>
              <CardTitle>Recent Students</CardTitle>
              <CardDescription>Latest student records</CardDescription>
            </CardHeader>
            <CardContent>
              {recentStudents && recentStudents.length > 0 ? (
                <Box sx={{ overflowX: 'auto' }}>
                  <table sx={{ width: '100%' }}>
                    <thead>
                      <tr sx={{ borderBottom: 1, borderColor: 'divider' }}>
                        <th sx={{ textAlign: 'left', py: 1, px: 2 }}>Name</th>
                        <th sx={{ textAlign: 'left', py: 1, px: 2 }}>Admission No.</th>
                        <th sx={{ textAlign: 'left', py: 1, px: 2 }}>Status</th>
                        <th sx={{ textAlign: 'left', py: 1, px: 2 }}>Registered</th>
                        <th sx={{ textAlign: 'left', py: 1, px: 2 }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recentStudents.map((student: Student) => (
                        <tr key={student.id} sx={{ borderBottom: 1, borderColor: 'divider', '&:hover': { bgcolor: 'action.hover' } }}>
                          <td sx={{ py: 1, px: 2, fontWeight: 500 }}>
                            {student.first_name} {student.last_name}
                          </td>
                          <td sx={{ py: 1, px: 2 }}>{student.admission_number}</td>
                          <td sx={{ py: 1, px: 2 }}>
                            <Badge
                              variant={
                                student.status === "active"
                                  ? "default"
                                  : student.status === "pending"
                                  ? "secondary"
                                  : "outline"
                              }
                            >
                              {student.status}
                            </Badge>
                          </td>
                          <td sx={{ py: 1, px: 2 }}>
                            {format(new Date(student.created_at), "PP")}
                          </td>
                          <td sx={{ py: 1, px: 2 }}>
                            <Button variant="ghost" size="sm" disabled title="Student details coming soon" aria-label="View student (coming soon)">View</Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </Box>
              ) : (
                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                  <PeopleIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} />
                  <p>No students found</p>
                </Box>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="admissions">
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <PersonAddIcon sx={{ height: 20, width: 20 }} />
                Admissions Management
              </CardTitle>
              <CardDescription>Process new student admissions</CardDescription>
            </CardHeader>
            <CardContent>
              <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
                <Button variant="outline" disabled title="New application coming soon" aria-label="New application (coming soon)" sx={{ height: 80, flexDirection: 'column' }}>
                  <PersonAddIcon sx={{ height: 24, width: 24, mb: 1 }} />
                  New Application
                </Button>
                <Button variant="outline" disabled title="Pending review coming soon" aria-label="Pending review (coming soon)" sx={{ height: 80, flexDirection: 'column' }}>
                  <AssignmentTurnedInIcon sx={{ height: 24, width: 24, mb: 1 }} />
                  Pending Review
                </Button>
                <Button variant="outline" disabled title="Admission letters coming soon" aria-label="Admission letters (coming soon)" sx={{ height: 80, flexDirection: 'column' }}>
                  <DescriptionIcon sx={{ height: 24, width: 24, mb: 1 }} />
                  Admission Letters
                </Button>
              </Box>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="transcripts">
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <DescriptionIcon sx={{ height: 20, width: 20 }} />
                Transcript Requests
              </CardTitle>
              <CardDescription>Process student transcript requests</CardDescription>
            </CardHeader>
            <CardContent>
              {transcriptRequests && transcriptRequests.length > 0 ? (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  {transcriptRequests.map((request: TranscriptRequest) => (
                    <Box
                      key={request.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                      <div>
                        <Box component="p" sx={{ fontWeight: 500 }}>
                          {request.students?.first_name} {request.students?.last_name}
                        </Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                          {request.students?.admission_number} • {request.request_type}
                        </Box>
                      </div>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Badge
                          variant={
                            request.status === "pending"
                              ? "secondary"
                              : request.status === "approved"
                              ? "default"
                              : "outline"
                          }
                        >
                          {request.status}
                        </Badge>
                        <Button size="sm" disabled title="Transcript processing coming soon" aria-label="Process transcript request (coming soon)">Process</Button>
                      </Box>
                    </Box>
                  ))}
                </Box>
              ) : (
                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                  <DescriptionIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} />
                  <p>No pending transcript requests</p>
                </Box>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="graduation">
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <SchoolIcon sx={{ height: 20, width: 20 }} />
                Graduation Management
              </CardTitle>
              <CardDescription>Manage graduation ceremonies and clearances</CardDescription>
            </CardHeader>
            <CardContent>
              <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
                <Button variant="outline" disabled title="Clearance status coming soon" aria-label="Clearance status (coming soon)" sx={{ height: 80, flexDirection: 'column' }}>
                  <AssignmentTurnedInIcon sx={{ height: 24, width: 24, mb: 1 }} />
                  Clearance Status
                </Button>
                <Button variant="outline" disabled title="Ceremony schedule coming soon" aria-label="Ceremony schedule (coming soon)" sx={{ height: 80, flexDirection: 'column' }}>
                  <CalendarTodayIcon sx={{ height: 24, width: 24, mb: 1 }} />
                  Ceremony Schedule
                </Button>
                <Button variant="outline" disabled title="Graduand list coming soon" aria-label="Graduand list (coming soon)" sx={{ height: 80, flexDirection: 'column' }}>
                  <SchoolIcon sx={{ height: 24, width: 24, mb: 1 }} />
                  Graduand List
                </Button>
              </Box>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </Box>
  );
}
