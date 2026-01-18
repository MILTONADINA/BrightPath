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
    <div className="container mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Vice Chancellor Dashboard</h1>
          <p className="text-muted-foreground">
            Welcome back, {user?.email?.split("@")[0]}. Here's your institution overview.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline">
            <CalendarTodayIcon className="mr-2 h-4 w-4" />
            Academic Calendar
          </Button>
          <Button>
            <NotificationsIcon className="mr-2 h-4 w-4" />
            Send Announcement
          </Button>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {statCards.map((stat) => (
          <Card key={stat.label}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{stat.label}</CardTitle>
              <stat.icon className={`h-4 w-4 ${stat.color}`} />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {statsLoading ? "..." : stat.value.toLocaleString()}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Main Content Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="faculties">Faculties</TabsTrigger>
          <TabsTrigger value="departments">Departments</TabsTrigger>
          <TabsTrigger value="financial">Financial</TabsTrigger>
          <TabsTrigger value="reports">Reports</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            {/* Faculties Overview */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <BusinessIcon className="h-5 w-5" />
                  Faculties
                </CardTitle>
                <CardDescription>Academic faculties and colleges</CardDescription>
              </CardHeader>
              <CardContent>
                {facultiesLoading ? (
                  <p>Loading faculties...</p>
                ) : faculties && faculties.length > 0 ? (
                  <div className="space-y-3">
                    {faculties.map((faculty) => (
                      <div
                        key={faculty.id}
                        className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/50 cursor-pointer"
                      >
                        <div>
                          <p className="font-medium">{faculty.name}</p>
                          <p className="text-sm text-muted-foreground">{faculty.code}</p>
                        </div>
                        <Badge variant={faculty.is_active ? "default" : "secondary"}>
                          {faculty.is_active ? "Active" : "Inactive"}
                        </Badge>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8 text-muted-foreground">
                    <BusinessIcon className="h-12 w-12 mx-auto mb-2 opacity-50" />
                    <p>No faculties configured yet</p>
                    <Button variant="link" className="mt-2">
                      Add Faculty
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Recent Announcements */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <NotificationsIcon className="h-5 w-5" />
                  Recent Announcements
                </CardTitle>
                <CardDescription>Latest university-wide communications</CardDescription>
              </CardHeader>
              <CardContent>
                {announcements && announcements.length > 0 ? (
                  <div className="space-y-3">
                    {announcements.map((ann) => (
                      <div
                        key={ann.id}
                        className="flex items-start justify-between p-3 border rounded-lg"
                      >
                        <div>
                          <p className="font-medium">{ann.title}</p>
                          <p className="text-sm text-muted-foreground">
                            {format(new Date(ann.created_at), "PPP")}
                          </p>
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
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8 text-muted-foreground">
                    <NotificationsIcon className="h-12 w-12 mx-auto mb-2 opacity-50" />
                    <p>No recent announcements</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Quick Actions */}
          <Card>
            <CardHeader>
              <CardTitle>Quick Actions</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-4">
                <Button variant="outline" className="h-24 flex-col">
                  <PeopleIcon className="h-6 w-6 mb-2" />
                  Manage DVCs
                </Button>
                <Button variant="outline" className="h-24 flex-col">
                  <BusinessIcon className="h-6 w-6 mb-2" />
                  Faculty Management
                </Button>
                <Button variant="outline" className="h-24 flex-col">
                  <AttachMoneyIcon className="h-6 w-6 mb-2" />
                  Financial Reports
                </Button>
                <Button variant="outline" className="h-24 flex-col">
                  <TrendingUpIcon className="h-6 w-6 mb-2" />
                  Academic Reports
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="faculties">
          <Card>
            <CardHeader>
              <CardTitle>Faculty Management</CardTitle>
              <CardDescription>Manage academic faculties and their leadership</CardDescription>
            </CardHeader>
            <div className="space-y-6">
              <FacultyList />
            </div>
          </Card>
        </TabsContent>
        
        <TabsContent value="departments">
          <Card>
            <CardHeader>
              <CardTitle>Department Management</CardTitle>
              <CardDescription>Manage academic departments and their chairs</CardDescription>
            </CardHeader>
            <div className="space-y-6">
              <DepartmentList />
            </div>
          </Card>
        </TabsContent>

        <TabsContent value="financial">
          <Card>
            <CardHeader>
              <CardTitle>Financial Overview</CardTitle>
              <CardDescription>University financial status and reports</CardDescription>
            </CardHeader>
              {/* Features coming soon placeholder removed for production 
              <p className="text-muted-foreground">Financial dashboard features coming soon...</p>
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
              <p className="text-muted-foreground">Reporting features coming soon...</p>
              */}
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
