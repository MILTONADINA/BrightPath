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
import { portalFileUploadsInBuild } from "@/lib/files/portal-upload-gate";
import { useAuth } from "@/contexts/AuthContext";
import { ErrorBoundary } from "@/components/shared/ErrorBoundary";
import Box from "@mui/material/Box";

const CoursesManagement = () => {
  const { hasRole } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isUploadDialogOpen, setIsUploadDialogOpen] = useState(false);

  const canManageCourses = hasRole("admin") || hasRole("principal") || hasRole("hod");
  // G4.5: no upload control or dialog in a release build (OWNER-FILE-001).
  const canUploadMaterials = portalFileUploadsInBuild() &&
    (hasRole("teacher") || hasRole("admin") || hasRole("principal") || hasRole("hod"));

  return (
    <ErrorBoundary>
      <DashboardLayout>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Courses Management</Box>
              <Box component="p" sx={{ color: 'text.secondary' }}>
                Manage courses, materials, and curriculum
              </Box>
            </div>
          </Box>

        <Tabs defaultValue="courses" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <TabsList>
            <TabsTrigger value="courses">Courses</TabsTrigger>
            <TabsTrigger value="materials">Course Materials</TabsTrigger>
          </TabsList>

          <TabsContent value="courses" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
              <Box sx={{ position: 'relative', flex: 1, maxWidth: '24rem' }}>
                <SearchIcon sx={{ position: 'absolute', top: '50%', transform: 'translateY(-50%)', left: 12, height: 16, width: 16, color: 'text.secondary' }} />
                <Input
                  placeholder="Search courses..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  sx={{ pl: 4.5 }}
                />
              </Box>
              {canManageCourses && (
                <Button onClick={() => setIsCreateDialogOpen(true)}>
                  <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
                  Add Course
                </Button>
              )}
            </Box>

            <CoursesTable searchQuery={searchQuery} />
          </TabsContent>

          <TabsContent value="materials" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
              <Box sx={{ position: 'relative', flex: 1, maxWidth: '24rem' }}>
                <SearchIcon sx={{ position: 'absolute', top: '50%', transform: 'translateY(-50%)', left: 12, height: 16, width: 16, color: 'text.secondary' }} />
                <Input
                  placeholder="Search materials..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  sx={{ pl: 4.5 }}
                />
              </Box>
              {canUploadMaterials && (
                <Button onClick={() => setIsUploadDialogOpen(true)}>
                  <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
                  Upload Material
                </Button>
              )}
            </Box>

            <CourseMaterialsTable searchQuery={searchQuery} />
          </TabsContent>
        </Tabs>

        <CreateCourseDialog
          open={isCreateDialogOpen}
          onOpenChange={setIsCreateDialogOpen}
        />

        {canUploadMaterials && (
          <UploadMaterialDialog
            open={isUploadDialogOpen}
            onOpenChange={setIsUploadDialogOpen}
          />
        )}
        </Box>
      </DashboardLayout>
    </ErrorBoundary>
  );
};

export default CoursesManagement;
