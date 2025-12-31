import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import DownloadIcon from "@mui/icons-material/Download";
import SearchIcon from "@mui/icons-material/Search";
import UploadIcon from "@mui/icons-material/Upload";
import { DashboardLayout } from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { StaffTable } from "@/components/staff/StaffTable";
import { AddStaffDialog } from "@/components/staff/AddStaffDialog";
import { PendingInvitationsTab } from "@/components/staff/PendingInvitationsTab";
import { QuotaWarningBanner } from "@/components/quota/QuotaWarningBanner";
import { useAuth } from "@/contexts/AuthContext";
import { useVisibility } from "@/hooks/useVisibility";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ImportWizard } from "@/components/import/ImportWizard";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { bulkImportStaff } from "@/lib/csvParser";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { exportToExcel } from "@/lib/excel-utils";
import { prodConsole } from "@/lib/production-logger";
import { USER_ROLES } from "@/lib/constants/roles";

const StaffManagement = () => {
  const { hasRole } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { visibilityFlags } = useVisibility();
  const [searchQuery, setSearchQuery] = useState("");
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [isImportDialogOpen, setIsImportDialogOpen] = useState(false);
  const [filterRole, setFilterRole] = useState<string>("all");

  const canManageStaff =
    visibilityFlags.canAddStaff || visibilityFlags.canImportStaff;

  const downloadTemplate = async () => {
    const templateData = [
      {
        full_name: "John Doe",
        email: "john.doe@school.com",
        phone: "+254712345678",
        role: "teacher",
        department_name: "Mathematics",
        hire_date: "2024-01-15",
      },
      {
        full_name: "Jane Smith",
        email: "jane.smith@school.com",
        phone: "+254723456789",
        role: "hod",
        department_name: "Science, Mathematics",
        hire_date: "2023-09-01",
      },
      {
        full_name: "Michael Johnson",
        email: "michael.j@school.com",
        phone: "+254734567890",
        role: "principal",
        department_name: "",
        hire_date: "2020-06-01",
      },
    ];

    await exportToExcel(
      templateData,
      "Staff_Import_Template",
      "Staff Template"
    );

    toast({
      title: "Template Downloaded",
      description:
        "Fill in the template with your staff data and upload to import",
    });
  };

  const handleImport = async (data: unknown[]) => {
    const result = await bulkImportStaff(data as Record<string, unknown>[]);

    if (result.success > 0) {
      queryClient.invalidateQueries({ queryKey: ["staff"] });
      queryClient.invalidateQueries({ queryKey: ["staff-invitations"] });

      // Display credentials if available
      if (result.credentials && result.credentials.length > 0) {
        const credentialsList = result.credentials
          .map((c) => `${c.name} (${c.email}): ${c.temporaryPassword}`)
          .join("\n");

        toast({
          title: "Import Successful",
          description: (
            <div className="space-y-2">
              <p>
                {result.success} staff created in database
                {result.failed > 0 ? `, ${result.failed} failed` : ""}
              </p>
              <div className="text-xs mt-2">
                <p className="font-semibold mb-1">
                  Login Credentials (if invitations sent):
                </p>
                <pre className="whitespace-pre-wrap bg-muted p-2 rounded text-xs max-h-40 overflow-y-auto">
                  {credentialsList}
                </pre>
              </div>
            </div>
          ),
          duration: 10000, // Show for 10 seconds
        });
      } else {
        toast({
          title: "Import Successful",
          description: `${result.success} staff created in database${
            result.failed > 0 ? `, ${result.failed} failed` : ""
          }`,
        });
      }
    }

    if (result.failed > 0 && result.errors && result.errors.length > 0) {
      toast({
        title: "Import Completed with Errors",
        description: `${result.failed} records failed. Check console for details.`,
        variant: "destructive",
      });
      prodConsole.error("Import errors:", result.errors);
    }

    return result;
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Quota Warning */}
        <QuotaWarningBanner
          featureKey="max_staff"
          label="Staff Members"
          unit=" staff"
        />

        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Staff Management</h1>
            <p className="text-muted-foreground">
              Manage staff members, roles, and departments
            </p>
          </div>
          {canManageStaff && (
            <div className="flex gap-2">
              <Button variant="outline" onClick={downloadTemplate}>
                <DownloadIcon className="mr-2 h-4 w-4" />
                Download Template
              </Button>
              <Button
                variant="outline"
                onClick={() => setIsImportDialogOpen(true)}
              >
                <UploadIcon className="mr-2 h-4 w-4" />
                Import Staff
              </Button>
              <Button onClick={() => setIsAddDialogOpen(true)}>
                <AddIcon className="mr-2 h-4 w-4" />
                Add Staff Member
              </Button>
            </div>
          )}
        </div>

        <Tabs value={filterRole} onValueChange={setFilterRole}>
          <div className="flex items-center justify-between">
            <TabsList>
              <TabsTrigger value="all">All Staff</TabsTrigger>
              <TabsTrigger value="teacher">Teachers</TabsTrigger>
              <TabsTrigger value="admin">Administrators</TabsTrigger>
              <TabsTrigger value="hod">HODs</TabsTrigger>
              <TabsTrigger value="exam_officer">Exam Officers</TabsTrigger>
              <TabsTrigger value="pending">Pending Invitations</TabsTrigger>
            </TabsList>

            {filterRole !== "pending" && (
              <div className="relative w-64">
                <SearchIcon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search staff..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                />
              </div>
            )}
          </div>

          {filterRole === "pending" ? (
            <TabsContent value="pending" className="mt-6">
              <PendingInvitationsTab />
            </TabsContent>
          ) : (
            <TabsContent value={filterRole} className="mt-6">
              <StaffTable searchQuery={searchQuery} roleFilter={filterRole} />
            </TabsContent>
          )}
        </Tabs>

        <AddStaffDialog
          open={isAddDialogOpen}
          onOpenChange={setIsAddDialogOpen}
        />

        <Dialog open={isImportDialogOpen} onOpenChange={setIsImportDialogOpen}>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Import Staff Members</DialogTitle>
              <DialogDescription>
                Upload a CSV or Excel file to bulk import staff members
              </DialogDescription>
            </DialogHeader>
            <ImportWizard
              title="Staff Import"
              description={`Import multiple staff members at once. Role must be one of: ${USER_ROLES.map(
                (r) => r.value
              ).join(", ")}`}
              requiredFields={["full_name", "role"]}
              optionalFields={[
                "email",
                "phone",
                "department_name",
                "hire_date",
              ]}
              fieldAliases={{
                full_name: ["name", "full name", "staff name"],
                department_name: [
                  "department",
                  "dept",
                  "department name",
                  "departments",
                ],
                hire_date: ["date hired", "employment date", "start date"],
                role: ["user role", "staff role", "position"],
                email: ["email address"],
              }}
              templateData={[
                {
                  full_name: "John Doe",
                  email: "john.doe@school.com",
                  phone: "+254712345678",
                  role: "teacher",
                  department_name: "Mathematics",
                  hire_date: "2024-01-15",
                },
                {
                  full_name: "Jane Smith",
                  email: "jane.smith@school.com",
                  phone: "+254723456789",
                  role: "hod",
                  department_name: "Science, Mathematics",
                  hire_date: "2023-09-01",
                },
              ]}
              dataCleaners={{
                email: (value) => value.toLowerCase().trim(),
                role: (value) => value.toLowerCase().trim(),
                department_name: (value) =>
                  typeof value === "string" ? value.trim() : value,
              }}
              onImport={handleImport}
              onComplete={() => setIsImportDialogOpen(false)}
            />
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
};

export default StaffManagement;
