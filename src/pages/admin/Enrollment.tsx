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

const Enrollment = () => {
  const { visibilityFlags } = useVisibility();
  const navigate = useNavigate();
  const [isAddStudentOpen, setIsAddStudentOpen] = useState(false);
  const [isAddStaffOpen, setIsAddStaffOpen] = useState(false);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Enrollment</h1>
          <p className="text-muted-foreground">
            Add and manage students and staff
          </p>
        </div>
      </div>

      <Tabs defaultValue="students" className="space-y-6">
        <TabsList>
          <TabsTrigger value="students">Students</TabsTrigger>
          <TabsTrigger value="staff">Staff</TabsTrigger>
        </TabsList>

        <TabsContent value="students" className="space-y-4">
          {visibilityFlags.canAddStudents ? (
            <>
              <div className="grid gap-4 md:grid-cols-2">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <PersonAddIcon className="h-5 w-5" />
                      Add Single Student
                    </CardTitle>
                    <CardDescription>
                      Manually add one student with guardian details
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Button className="w-full" onClick={() => setIsAddStudentOpen(true)}>
                      Add Student
                    </Button>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <UploadIcon className="h-5 w-5" />
                      Bulk Import Students
                    </CardTitle>
                    <CardDescription>
                      Upload CSV with student and guardian data
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Button
                      variant="outline"
                      className="w-full"
                      onClick={() => navigate("/admin/data-tools?type=students")}
                    >
                      Import CSV
                    </Button>
                  </CardContent>
                </Card>
              </div>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <PeopleIcon className="h-5 w-5" />
                    Student Directory
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground mb-4">
                    View and manage enrolled students
                  </p>
                  <Button
                    variant="outline"
                    className="w-full"
                    onClick={() => navigate("/students")}
                  >
                    Go to Student Directory
                  </Button>
                </CardContent>
              </Card>
            </>
          ) : (
            <Card>
              <CardContent className="pt-6">
                <p className="text-sm text-muted-foreground text-center">
                  You don't have permission to add students. Please contact your administrator.
                </p>
                <Button
                  variant="outline"
                  className="w-full mt-4"
                  onClick={() => navigate("/students")}
                >
                  View Student Directory
                </Button>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="staff" className="space-y-4">
          {visibilityFlags.canAddStaff ? (
            <>
              <div className="grid gap-4 md:grid-cols-2">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <PersonAddIcon className="h-5 w-5" />
                      Add Single Staff
                    </CardTitle>
                    <CardDescription>
                      Manually add one staff member with role and department
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Button className="w-full" onClick={() => setIsAddStaffOpen(true)}>
                      Add Staff
                    </Button>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <UploadIcon className="h-5 w-5" />
                      Bulk Import Staff
                    </CardTitle>
                    <CardDescription>
                      Upload CSV with staff details and role assignments
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Button
                      variant="outline"
                      className="w-full"
                      onClick={() => navigate("/admin/data-tools?type=staff")}
                    >
                      Import CSV
                    </Button>
                  </CardContent>
                </Card>
              </div>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <WorkIcon className="h-5 w-5" />
                    Staff Directory
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground mb-4">
                    View and manage staff members
                  </p>
                  <Button
                    variant="outline"
                    className="w-full"
                    onClick={() => navigate("/staff")}
                  >
                    Go to Staff Directory
                  </Button>
                </CardContent>
              </Card>
            </>
          ) : (
            <Card>
              <CardContent className="pt-6">
                <p className="text-sm text-muted-foreground text-center">
                  You don't have permission to add staff. Please contact your administrator.
                </p>
                <Button
                  variant="outline"
                  className="w-full mt-4"
                  onClick={() => navigate("/staff")}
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
    </div>
  );
};

export default Enrollment;
