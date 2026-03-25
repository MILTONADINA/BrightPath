import { useState } from "react";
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
import { ErrorState } from "@/components/shared/ErrorState";
import { useAuth } from "@/contexts/AuthContext";
import { useVCStats, useVCFaculties, useVCAnnouncements } from "@/hooks/useUniversity";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FacultyList } from "@/components/university/FacultyList";
import { DepartmentList } from "@/components/university/DepartmentList";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

export default function VCDashboard() {
  const { t } = useTranslation('pages');
  const { user, profile, error: authError } = useAuth();
  const tenantId = profile?.tenant_id || "";
  const [activeTab, setActiveTab] = useState("overview");

  // Use hooks instead of inline queries
  const { data: stats, isLoading: statsLoading, error: statsError } = useVCStats(tenantId);
  const { data: faculties, isLoading: facultiesLoading, error: facultiesError } = useVCFaculties(tenantId);
  const { data: announcements, error: announcementsError } = useVCAnnouncements(tenantId);

  const statCards = [
    { label: "Total Students", value: stats?.students || 0, icon: SchoolIcon, color: "text-blue-600" },
    { label: "Academic Staff", value: stats?.staff || 0, icon: PeopleIcon, color: "text-green-600" },
    { label: "Faculties", value: stats?.faculties || 0, icon: BusinessIcon, color: "text-purple-600" },
    { label: "Departments", value: stats?.departments || 0, icon: MenuBookIcon, color: "text-orange-600" },
    { label: "Programs", value: stats?.programs || 0, icon: DescriptionIcon, color: "text-cyan-600" },
    { label: "Active Courses", value: stats?.courses || 0, icon: BarChartIcon, color: "text-pink-600" },
  ];

  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2, p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <Box component="h1" className="tracking-tight" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Vice Chancellor Dashboard</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Welcome back, {user?.email?.split("@")[0]}. Here's your institution overview.
          </Box>
        </div>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="outline">
            <CalendarTodayIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Academic Calendar
          </Button>
          <Button>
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
              <stat.icon className={`h-4 w-4 ${stat.color}`} />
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
                        key={faculty.id} className="hover:bg-muted/50" sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: '8px', cursor: 'pointer' }}>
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
                    <Button variant="link" sx={{ mt: 1 }}>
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
                <Button variant="outline" sx={{ height: 96, flexDirection: 'column' }}>
                  <PeopleIcon sx={{ height: 24, width: 24, mb: 1 }} />
                  Manage DVCs
                </Button>
                <Button variant="outline" sx={{ height: 96, flexDirection: 'column' }}>
                  <BusinessIcon sx={{ height: 24, width: 24, mb: 1 }} />
                  Faculty Management
                </Button>
                <Button variant="outline" sx={{ height: 96, flexDirection: 'column' }}>
                  <AttachMoneyIcon sx={{ height: 24, width: 24, mb: 1 }} />
                  Financial Reports
                </Button>
                <Button variant="outline" sx={{ height: 96, flexDirection: 'column' }}>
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
              {/* Features coming soon placeholder removed for production 
              <Box component="p" sx={{ color: 'text.secondary' }}>Financial dashboard features coming soon...</Box>
              */}
          </Card>
        </TabsContent>

        <TabsContent value="reports">
          <Card>
            <CardHeader>
              <CardTitle>Reports & Analytics</CardTitle>
              <CardDescription>Generate and view institutional reports</CardDescription>
            </CardHeader>
              {/* Features coming soon placeholder removed for production 
              <Box component="p" sx={{ color: 'text.secondary' }}>Reporting features coming soon...</Box>
              */}
          </Card>
        </TabsContent>
      </Tabs>
    </Box>
  );
}
