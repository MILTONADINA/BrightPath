import { useState } from "react";
import AssignmentTurnedInIcon from "@mui/icons-material/AssignmentTurnedIn";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import DescriptionIcon from "@mui/icons-material/Description";
import DownloadIcon from "@mui/icons-material/Download";
import PeopleIcon from "@mui/icons-material/People";
import PersonAddIcon from "@mui/icons-material/PersonAdd";
import SchoolIcon from "@mui/icons-material/School";
import SearchIcon from "@mui/icons-material/Search";
import { ErrorState } from "@/components/shared/ErrorState";
import { useAuth } from "@/contexts/AuthContext";
import { useRegistrarStats, useRecentStudents, useTranscriptRequests, type Student, type TranscriptRequest } from "@/hooks/useUniversity";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";

export default function RegistrarDashboard() {
  const { t } = useTranslation('pages');
  const { tenantId, error: authError } = useAuth();
  const [activeTab, setActiveTab] = useState("students");
  const [searchTerm, setSearchTerm] = useState("");

  // Use hooks instead of inline queries
  const { data: stats, isLoading, error: statsError } = useRegistrarStats(tenantId);
  const { data: recentStudents, isLoading: recentStudentsLoading, error: recentStudentsError } = useRecentStudents(tenantId);
  const { data: transcriptRequests, error: transcriptRequestsError } = useTranscriptRequests(tenantId);

  const statCards = [
    { label: "Total Students", value: stats?.totalStudents || 0, icon: PeopleIcon, color: "text-blue-600" },
    { label: "Active Students", value: stats?.activeStudents || 0, icon: SchoolIcon, color: "text-green-600" },
    { label: "Pending Admissions", value: stats?.pendingAdmissions || 0, icon: PersonAddIcon, color: "text-orange-600" },
    { label: "Transcript Requests", value: stats?.transcriptRequests || 0, icon: DescriptionIcon, color: "text-purple-600" },
  ];

  return (
    <div className="container mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Registrar Dashboard</h1>
          <p className="text-muted-foreground">
            Student records, admissions, and academic administration
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline">
            <DownloadIcon className="mr-2 h-4 w-4" />
            Export Records
          </Button>
          <Button>
            <PersonAddIcon className="mr-2 h-4 w-4" />
            New Admission
          </Button>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {statCards.map((stat) => (
          <Card key={stat.label}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{stat.label}</CardTitle>
              <stat.icon className={`h-4 w-4 ${stat.color}`} />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {isLoading ? "..." : stat.value.toLocaleString()}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Main Content */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="students">Student Records</TabsTrigger>
          <TabsTrigger value="admissions">Admissions</TabsTrigger>
          <TabsTrigger value="transcripts">Transcripts</TabsTrigger>
          <TabsTrigger value="graduation">Graduation</TabsTrigger>
        </TabsList>

        <TabsContent value="students" className="space-y-4">
          {/* Search */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <SearchIcon className="h-5 w-5" />
                Student Search
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex gap-4">
                <Input
                  placeholder="Search by name or admission number..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="max-w-md"
                />
                <Button variant="outline">Advanced Search</Button>
              </div>
            </CardContent>
          </Card>

          {/* Student List */}
          <Card>
            <CardHeader>
              <CardTitle>Recent Students</CardTitle>
              <CardDescription>Latest student records</CardDescription>
            </CardHeader>
            <CardContent>
              {studentsLoading ? (
                <p>Loading students...</p>
              ) : recentStudents && recentStudents.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b">
                        <th className="text-left py-2 px-4">Name</th>
                        <th className="text-left py-2 px-4">Admission No.</th>
                        <th className="text-left py-2 px-4">Email</th>
                        <th className="text-left py-2 px-4">Status</th>
                        <th className="text-left py-2 px-4">Registered</th>
                        <th className="text-left py-2 px-4">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recentStudents.map((student: Student) => (
                        <tr key={student.id} className="border-b hover:bg-muted/50">
                          <td className="py-2 px-4 font-medium">
                            {student.first_name} {student.last_name}
                          </td>
                          <td className="py-2 px-4">{student.admission_number}</td>
                          <td className="py-2 px-4">{student.email}</td>
                          <td className="py-2 px-4">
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
                          <td className="py-2 px-4">
                            {format(new Date(student.created_at), "PP")}
                          </td>
                          <td className="py-2 px-4">
                            <Button variant="ghost" size="sm">View</Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <PeopleIcon className="h-12 w-12 mx-auto mb-2 opacity-50" />
                  <p>No students found</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="admissions">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <PersonAddIcon className="h-5 w-5" />
                Admissions Management
              </CardTitle>
              <CardDescription>Process new student admissions</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-3">
                <Button variant="outline" className="h-20 flex-col">
                  <PersonAddIcon className="h-6 w-6 mb-2" />
                  New Application
                </Button>
                <Button variant="outline" className="h-20 flex-col">
                  <AssignmentTurnedInIcon className="h-6 w-6 mb-2" />
                  Pending Review
                </Button>
                <Button variant="outline" className="h-20 flex-col">
                  <DescriptionIcon className="h-6 w-6 mb-2" />
                  Admission Letters
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="transcripts">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <DescriptionIcon className="h-5 w-5" />
                Transcript Requests
              </CardTitle>
              <CardDescription>Process student transcript requests</CardDescription>
            </CardHeader>
            <CardContent>
              {transcriptRequests && transcriptRequests.length > 0 ? (
                <div className="space-y-3">
                  {transcriptRequests.map((request: TranscriptRequest) => (
                    <div
                      key={request.id}
                      className="flex items-center justify-between p-4 border rounded-lg"
                    >
                      <div>
                        <p className="font-medium">
                          {request.students?.first_name} {request.students?.last_name}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {request.students?.admission_number} • {request.request_type}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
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
                        <Button size="sm">Process</Button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <DescriptionIcon className="h-12 w-12 mx-auto mb-2 opacity-50" />
                  <p>No pending transcript requests</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="graduation">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <SchoolIcon className="h-5 w-5" />
                Graduation Management
              </CardTitle>
              <CardDescription>Manage graduation ceremonies and clearances</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-3">
                <Button variant="outline" className="h-20 flex-col">
                  <AssignmentTurnedInIcon className="h-6 w-6 mb-2" />
                  Clearance Status
                </Button>
                <Button variant="outline" className="h-20 flex-col">
                  <CalendarTodayIcon className="h-6 w-6 mb-2" />
                  Ceremony Schedule
                </Button>
                <Button variant="outline" className="h-20 flex-col">
                  <SchoolIcon className="h-6 w-6 mb-2" />
                  Graduand List
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
