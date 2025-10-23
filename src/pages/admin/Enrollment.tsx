import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { UserPlus, Upload, Users, Briefcase, AlertCircle } from "lucide-react";
import { useVisibility } from "@/hooks/useVisibility";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AddStudentDialog } from "@/components/students/AddStudentDialog";
import { AddStaffDialog } from "@/components/staff/AddStaffDialog";

const Enrollment = () => {
  const { visibilityFlags } = useVisibility();
  const navigate = useNavigate();
  const [isAddStudentOpen, setIsAddStudentOpen] = useState(false);
  const [isAddStaffOpen, setIsAddStaffOpen] = useState(false);

  if (!visibilityFlags.canAddStudents && !visibilityFlags.canAddStaff) {
    return (
      <div className="space-y-6">
        <Alert>
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            You don't have permission to manage enrollment. Contact your administrator.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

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
          {!visibilityFlags.canAddStudents ? (
            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                Student enrollment is only available to school administrators.
              </AlertDescription>
            </Alert>
          ) : (
            <>
              <div className="grid gap-4 md:grid-cols-2">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <UserPlus className="h-5 w-5" />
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
                      <Upload className="h-5 w-5" />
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
                      onClick={() => navigate("/csv-management")}
                    >
                      Import CSV
                    </Button>
                  </CardContent>
                </Card>
              </div>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Users className="h-5 w-5" />
                    Student Directory
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground">
                    View and manage enrolled students
                  </p>
                </CardContent>
              </Card>
            </>
          )}
        </TabsContent>

        <TabsContent value="staff" className="space-y-4">
          {!visibilityFlags.canAddStaff ? (
            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                Staff management is only available to school administrators.
              </AlertDescription>
            </Alert>
          ) : (
            <>
              <div className="grid gap-4 md:grid-cols-2">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <UserPlus className="h-5 w-5" />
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
                      <Upload className="h-5 w-5" />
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
                      onClick={() => navigate("/csv-management")}
                    >
                      Import CSV
                    </Button>
                  </CardContent>
                </Card>
              </div>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Briefcase className="h-5 w-5" />
                    Staff Directory
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground">
                    View and manage staff members
                  </p>
                </CardContent>
              </Card>
            </>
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
