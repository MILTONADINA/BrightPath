import { useState } from "react";
import { useNavigate } from "react-router-dom";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import BarChartIcon from "@mui/icons-material/BarChart";
import BusinessIcon from "@mui/icons-material/Business";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import DescriptionIcon from "@mui/icons-material/Description";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import NotificationsIcon from "@mui/icons-material/Notifications";
import PeopleIcon from "@mui/icons-material/People";
import SchoolIcon from "@mui/icons-material/School";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";

import { useAuth } from "@/contexts/AuthContext";
import { useVCStats, useVCFaculties, useVCAnnouncements } from "@/hooks/useUniversity";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FacultyList } from "@/components/university/FacultyList";
import { DepartmentList } from "@/components/university/DepartmentList";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";

import Box from "@mui/material/Box";

export default function VCDashboard() {

  const navigate = useNavigate();
  const { user, profile, } = useAuth();
  const tenantId = profile?.tenant_id || "";
  const [activeTab, setActiveTab] = useState("overview");

  // Use hooks instead of inline queries
  const { data: stats, isLoading: statsLoading, } = useVCStats(tenantId);
  const { data: faculties, isLoading: facultiesLoading, } = useVCFaculties(tenantId);
  const { data: announcements, } = useVCAnnouncements(tenantId);

  const statCards = [
    { label: "Total Students", value: stats?.students || 0, icon: SchoolIcon, color: "#2563eb" },
    { label: "Academic Staff", value: stats?.staff || 0, icon: PeopleIcon, color: "#16a34a" },
    { label: "Faculties", value: stats?.faculties || 0, icon: BusinessIcon, color: "#9333ea" },
    { label: "Departments", value: stats?.departments || 0, icon: MenuBookIcon, color: "#ea580c" },
    { label: "Programs", value: stats?.programs || 0, icon: DescriptionIcon, color: "#0891b2" },
    { label: "Active Courses", value: stats?.courses || 0, icon: BarChartIcon, color: "#db2777" },
  ];

  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2, p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Vice Chancellor Dashboard</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Welcome back, {user?.email?.split("@")[0]}. Here's your institution overview.
          </Box>
        </div>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="outline" onClick={() => navigate("/academic/calendar")}>
            <CalendarTodayIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Academic Calendar
          </Button>
          <Button onClick={() => navigate("/communication/announcements")}>
            <NotificationsIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Send Announcement
          </Button>
        </Box>
      </Box>

      {/* Stats Grid */}
      <Box sx={{ gridTemplateColumns: { xl: 'repeat(6, 1fr)' } ,  display: 'grid', gap: 2 }}>
        {statCards.map((stat) => (
          <Card key={stat.label}>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{stat.label}</CardTitle>
              <stat.icon sx={{ fontSize: 16, color: stat.color }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                {statsLoading ? "..." : stat.value.toLocaleString()}
              </Box>
            </CardContent>
          </Card>
        ))}
      </Box>

      {/* Main Content Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="faculties">Faculties</TabsTrigger>
          <TabsTrigger value="departments">Departments</TabsTrigger>
          <TabsTrigger value="financial">Financial</TabsTrigger>
          <TabsTrigger value="reports">Reports</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 2 }}>
            {/* Faculties Overview */}
            <Card>
              <CardHeader>
                <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <BusinessIcon sx={{ height: 20, width: 20 }} />
                  Faculties
                </CardTitle>
                <CardDescription>Academic faculties and colleges</CardDescription>
              </CardHeader>
              <CardContent>
                {facultiesLoading ? (
                  <p>Loading faculties...</p>
                ) : faculties && faculties.length > 0 ? (
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                    {faculties.map((faculty) => (
                      <Box
                        key={faculty.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: '8px', cursor: 'pointer', '&:hover': { bgcolor: 'action.hover' } }}>
                        <div>
                          <Box component="p" sx={{ fontWeight: 500 }}>{faculty.name}</Box>
                          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{faculty.code}</Box>
                        </div>
                        <Badge variant={faculty.is_active ? "default" : "secondary"}>
                          {faculty.is_active ? "Active" : "Inactive"}
                        </Badge>
                      </Box>
                    ))}
                  </Box>
                ) : (
                  <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                    <BusinessIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} />
                    <p>No faculties configured yet</p>
                    <Button variant="link" sx={{ mt: 1 }} onClick={() => setActiveTab("faculties")}>
                      Add Faculty
                    </Button>
                  </Box>
                )}
              </CardContent>
            </Card>

            {/* Recent Announcements */}
            <Card>
              <CardHeader>
                <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <NotificationsIcon sx={{ height: 20, width: 20 }} />
                  Recent Announcements
                </CardTitle>
                <CardDescription>Latest university-wide communications</CardDescription>
              </CardHeader>
              <CardContent>
                {announcements && announcements.length > 0 ? (
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                    {announcements.map((ann) => (
                      <Box
                        key={ann.id} sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                        <div>
                          <Box component="p" sx={{ fontWeight: 500 }}>{ann.title}</Box>
                          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                            {format(new Date(ann.created_at), "PPP")}
                          </Box>
                        </div>
                        {ann.priority && (
                          <Badge
                            variant={
                              ann.priority === "high"
                                ? "destructive"
                                : ann.priority === "medium"
                                ? "default"
                                : "secondary"
                            }
                          >
                            {ann.priority}
                          </Badge>
                        )}
                      </Box>
                    ))}
                  </Box>
                ) : (
                  <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                    <NotificationsIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} />
                    <p>No recent announcements</p>
                  </Box>
                )}
              </CardContent>
            </Card>
          </Box>

          {/* Quick Actions */}
          <Card>
            <CardHeader>
              <CardTitle>Quick Actions</CardTitle>
            </CardHeader>
            <CardContent>
              <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
                <Button variant="outline" sx={{ height: 96, flexDirection: 'column' }} onClick={() => navigate("/admin/users-roles")}>
                  <PeopleIcon sx={{ height: 24, width: 24, mb: 1 }} />
                  Manage DVCs
                </Button>
                <Button variant="outline" sx={{ height: 96, flexDirection: 'column' }} onClick={() => setActiveTab("faculties")}>
                  <BusinessIcon sx={{ height: 24, width: 24, mb: 1 }} />
                  Faculty Management
                </Button>
                <Button variant="outline" sx={{ height: 96, flexDirection: 'column' }} onClick={() => navigate("/finance/reports")}>
                  <AttachMoneyIcon sx={{ height: 24, width: 24, mb: 1 }} />
                  Financial Reports
                </Button>
                <Button variant="outline" sx={{ height: 96, flexDirection: 'column' }} onClick={() => navigate("/reports")}>
                  <TrendingUpIcon sx={{ height: 24, width: 24, mb: 1 }} />
                  Academic Reports
                </Button>
              </Box>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="faculties">
          <Card>
            <CardHeader>
              <CardTitle>Faculty Management</CardTitle>
              <CardDescription>Manage academic faculties and their leadership</CardDescription>
            </CardHeader>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
              <FacultyList />
            </Box>
          </Card>
        </TabsContent>
        
        <TabsContent value="departments">
          <Card>
            <CardHeader>
              <CardTitle>Department Management</CardTitle>
              <CardDescription>Manage academic departments and their chairs</CardDescription>
            </CardHeader>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
              <DepartmentList />
            </Box>
          </Card>
        </TabsContent>

        <TabsContent value="financial">
          <Card>
            <CardHeader>
              <CardTitle>Financial Overview</CardTitle>
              <CardDescription>University financial status and reports</CardDescription>
            </CardHeader>
            <CardContent>
              <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1.5 }}>
                <AttachMoneyIcon sx={{ height: 48, width: 48, opacity: 0.5 }} />
                <Box component="p">Financial dashboards, revenue and fee analytics for the institution.</Box>
                <Button onClick={() => navigate("/finance/dashboard")}>
                  <AttachMoneyIcon sx={{ mr: 1, height: 16, width: 16 }} />
                  Open Finance Dashboard
                </Button>
                <Button variant="outline" onClick={() => navigate("/finance/reports")}>
                  View Financial Reports
                </Button>
              </Box>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="reports">
          <Card>
            <CardHeader>
              <CardTitle>Reports & Analytics</CardTitle>
              <CardDescription>Generate and view institutional reports</CardDescription>
            </CardHeader>
            <CardContent>
              <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1.5 }}>
                <DescriptionIcon sx={{ height: 48, width: 48, opacity: 0.5 }} />
                <Box component="p">Generate academic, enrolment and performance reports across the institution.</Box>
                <Button onClick={() => navigate("/reports")}>
                  <DescriptionIcon sx={{ mr: 1, height: 16, width: 16 }} />
                  Open Reports
                </Button>
                <Button variant="outline" onClick={() => navigate("/analytics/advanced")}>
                  Advanced Analytics
                </Button>
              </Box>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </Box>
  );
}
