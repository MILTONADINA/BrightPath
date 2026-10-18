import { useState } from "react";
import PeopleIcon from "@mui/icons-material/People";
import PersonAddIcon from "@mui/icons-material/PersonAdd";
import UploadIcon from "@mui/icons-material/Upload";
import WorkIcon from "@mui/icons-material/Work";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { useVisibility } from "@/hooks/useVisibility";
import { AddStudentDialog } from "@/components/students/AddStudentDialog";
import { AddStaffDialog } from "@/components/staff/AddStaffDialog";
import Box from "@mui/material/Box";

const Enrollment = () => {
  const { visibilityFlags } = useVisibility();
  const navigate = useNavigate();
  const [isAddStudentOpen, setIsAddStudentOpen] = useState(false);
  const [isAddStaffOpen, setIsAddStaffOpen] = useState(false);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Enrollment</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Add and manage students and staff
          </Box>
        </div>
      </Box>

      <Tabs defaultValue="students" sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <TabsList>
          <TabsTrigger value="students">Students</TabsTrigger>
          <TabsTrigger value="staff">Staff</TabsTrigger>
        </TabsList>

        <TabsContent value="students" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {visibilityFlags.canAddStudents ? (
            <>
              <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 2 }}>
                <Card>
                  <CardHeader>
                    <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <PersonAddIcon sx={{ height: 20, width: 20 }} />
                      Add Single Student
                    </CardTitle>
                    <CardDescription>
                      Manually add one student with guardian details
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Button sx={{ width: '100%' }} onClick={() => setIsAddStudentOpen(true)}>
                      Add Student
                    </Button>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <UploadIcon sx={{ height: 20, width: 20 }} />
                      Bulk Import Students
                    </CardTitle>
                    <CardDescription>
                      Upload CSV with student and guardian data
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Button
                      variant="outline"
                      sx={{ width: '100%' }}
                      onClick={() => { void navigate("/admin/data-tools?type=students"); /* navigate result is handled by the router */ }}
                    >
                      Import CSV
                    </Button>
                  </CardContent>
                </Card>
              </Box>

              <Card>
                <CardHeader>
                  <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <PeopleIcon sx={{ height: 20, width: 20 }} />
                    Student Directory
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 2 }}>
                    View and manage enrolled students
                  </Box>
                  <Button
                    variant="outline"
                    sx={{ width: '100%' }}
                    onClick={() => { void navigate("/students"); /* navigate result is handled by the router */ }}
                  >
                    Go to Student Directory
                  </Button>
                </CardContent>
              </Card>
            </>
          ) : (
            <Card>
              <CardContent sx={{ pt: 3 }}>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', textAlign: 'center' }}>
                  You don't have permission to add students. Please contact your administrator.
                </Box>
                <Button
                  variant="outline"
                  sx={{ width: '100%', mt: 2 }}
                  onClick={() => { void navigate("/students"); /* navigate result is handled by the router */ }}
                >
                  View Student Directory
                </Button>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="staff" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {visibilityFlags.canAddStaff ? (
            <>
              <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 2 }}>
                <Card>
                  <CardHeader>
                    <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <PersonAddIcon sx={{ height: 20, width: 20 }} />
                      Add Single Staff
                    </CardTitle>
                    <CardDescription>
                      Manually add one staff member with role and department
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Button sx={{ width: '100%' }} onClick={() => setIsAddStaffOpen(true)}>
                      Add Staff
                    </Button>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <UploadIcon sx={{ height: 20, width: 20 }} />
                      Bulk Import Staff
                    </CardTitle>
                    <CardDescription>
                      Upload CSV with staff details and role assignments
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Button
                      variant="outline"
                      sx={{ width: '100%' }}
                      onClick={() => { void navigate("/admin/data-tools?type=staff"); /* navigate result is handled by the router */ }}
                    >
                      Import CSV
                    </Button>
                  </CardContent>
                </Card>
              </Box>

              <Card>
                <CardHeader>
                  <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <WorkIcon sx={{ height: 20, width: 20 }} />
                    Staff Directory
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 2 }}>
                    View and manage staff members
                  </Box>
                  <Button
                    variant="outline"
                    sx={{ width: '100%' }}
                    onClick={() => { void navigate("/staff"); /* navigate result is handled by the router */ }}
                  >
                    Go to Staff Directory
                  </Button>
                </CardContent>
              </Card>
            </>
          ) : (
            <Card>
              <CardContent sx={{ pt: 3 }}>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', textAlign: 'center' }}>
                  You don't have permission to add staff. Please contact your administrator.
                </Box>
                <Button
                  variant="outline"
                  sx={{ width: '100%', mt: 2 }}
                  onClick={() => { void navigate("/staff"); /* navigate result is handled by the router */ }}
                >
                  View Staff Directory
                </Button>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>

      <AddStudentDialog
        open={isAddStudentOpen}
        onOpenChange={setIsAddStudentOpen}
      />

      <AddStaffDialog
        open={isAddStaffOpen}
        onOpenChange={setIsAddStaffOpen}
      />
    </Box>
  );
};

export default Enrollment;
