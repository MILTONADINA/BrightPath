import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import SearchIcon from "@mui/icons-material/Search";
import { DashboardLayout } from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CoursesTable } from "@/components/courses/CoursesTable";
import { CourseMaterialsTable } from "@/components/courses/CourseMaterialsTable";
import { CreateCourseDialog } from "@/components/courses/CreateCourseDialog";
import { UploadMaterialDialog } from "@/components/courses/UploadMaterialDialog";
import { useAuth } from "@/contexts/AuthContext";
import { ErrorBoundary } from "@/components/shared/ErrorBoundary";

const CoursesManagement = () => {
  const { hasRole } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isUploadDialogOpen, setIsUploadDialogOpen] = useState(false);

  const canManageCourses = hasRole("admin") || hasRole("principal") || hasRole("hod");
  const canUploadMaterials = hasRole("teacher") || hasRole("admin") || hasRole("principal") || hasRole("hod");

  return (
    <ErrorBoundary>
      <DashboardLayout>
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold">Courses Management</h1>
              <p className="text-muted-foreground">
                Manage courses, materials, and curriculum
              </p>
            </div>
          </div>

        <Tabs defaultValue="courses" className="space-y-4">
          <TabsList>
            <TabsTrigger value="courses">Courses</TabsTrigger>
            <TabsTrigger value="materials">Course Materials</TabsTrigger>
          </TabsList>

          <TabsContent value="courses" className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div className="relative flex-1 max-w-sm">
                <SearchIcon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search courses..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                />
              </div>
              {canManageCourses && (
                <Button onClick={() => setIsCreateDialogOpen(true)}>
                  <AddIcon className="mr-2 h-4 w-4" />
                  Add Course
                </Button>
              )}
            </div>

            <CoursesTable searchQuery={searchQuery} />
          </TabsContent>

          <TabsContent value="materials" className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div className="relative flex-1 max-w-sm">
                <SearchIcon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search materials..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                />
              </div>
              {canUploadMaterials && (
                <Button onClick={() => setIsUploadDialogOpen(true)}>
                  <AddIcon className="mr-2 h-4 w-4" />
                  Upload Material
                </Button>
              )}
            </div>

            <CourseMaterialsTable searchQuery={searchQuery} />
          </TabsContent>
        </Tabs>

        <CreateCourseDialog
          open={isCreateDialogOpen}
          onOpenChange={setIsCreateDialogOpen}
        />

        <UploadMaterialDialog
          open={isUploadDialogOpen}
          onOpenChange={setIsUploadDialogOpen}
        />
        </div>
      </DashboardLayout>
    </ErrorBoundary>
  );
};

export default CoursesManagement;
