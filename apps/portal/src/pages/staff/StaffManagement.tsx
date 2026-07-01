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
import { useToast } from "@/hooks/useToast";
import { useQueryClient } from "@tanstack/react-query";
import { exportToExcel } from "@/lib/excel-utils";
import { prodConsole } from "@/lib/production-logger";
import { USER_ROLES } from "@/lib/constants/roles";
import Box from "@mui/material/Box";

const StaffManagement = () => {
  const { profile } = useAuth();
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
    if (!profile?.id || !profile?.tenant_id || !profile?.school_id) {
      toast({
        title: "Not authenticated",
        description: "Missing account context. Please sign in again.",
        variant: "destructive",
      });
      return { success: 0, failed: data.length, errors: [], credentials: [] };
    }

    const result = await bulkImportStaff(data as Record<string, unknown>[], {
      userId: profile.id,
      tenantId: profile.tenant_id,
      schoolId: profile.school_id,
    });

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
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <p>
                {result.success} staff created in database
                {result.failed > 0 ? `, ${result.failed} failed` : ""}
              </p>
              <Box sx={{ fontSize: '0.75rem', mt: 1 }}>
                <Box component="p" sx={{ fontWeight: 600, mb: 0.5 }}>
                  Login Credentials (if invitations sent):
                </Box>
                <Box component="pre" sx={{ maxHeight: 160, whiteSpace: 'pre-wrap', bgcolor: 'grey.100', p: 1, borderRadius: 1, fontSize: '0.75rem', overflowY: 'auto' }}>
                  {credentialsList}
                </Box>
              </Box>
            </Box>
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
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {/* Quota Warning */}
        <QuotaWarningBanner
          featureKey="max_staff"
          label="Staff Members"
          unit=" staff"
        />

        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Staff Management</Box>
            <Box component="p" sx={{ color: 'text.secondary' }}>
              Manage staff members, roles, and departments
            </Box>
          </div>
          {canManageStaff && (
            <Box sx={{ display: 'flex', gap: 1 }}>
              <Button variant="outline" onClick={downloadTemplate}>
                <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />
                Download Template
              </Button>
              <Button
                variant="outline"
                onClick={() => setIsImportDialogOpen(true)}
              >
                <UploadIcon sx={{ mr: 1, height: 16, width: 16 }} />
                Import Staff
              </Button>
              <Button onClick={() => setIsAddDialogOpen(true)}>
                <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
                Add Staff Member
              </Button>
            </Box>
          )}
        </Box>

        <Tabs value={filterRole} onValueChange={setFilterRole}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <TabsList>
              <TabsTrigger value="all">All Staff</TabsTrigger>
              <TabsTrigger value="teacher">Teachers</TabsTrigger>
              <TabsTrigger value="admin">Administrators</TabsTrigger>
              <TabsTrigger value="hod">HODs</TabsTrigger>
              <TabsTrigger value="exam_officer">Exam Officers</TabsTrigger>
              <TabsTrigger value="pending">Pending Invitations</TabsTrigger>
            </TabsList>

            {filterRole !== "pending" && (
              <Box sx={{ position: 'relative', width: '256px' }}>
                <SearchIcon sx={{ position: 'absolute', top: '50%', transform: 'translateY(-50%)', left: 12, height: 16, width: 16, color: 'text.secondary' }} />
                <Input
                  placeholder="Search staff..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  sx={{ pl: 4.5 }}
                />
              </Box>
            )}
          </Box>

          {filterRole === "pending" ? (
            <TabsContent value="pending" sx={{ mt: 3 }}>
              <PendingInvitationsTab />
            </TabsContent>
          ) : (
            <TabsContent value={filterRole} sx={{ mt: 3 }}>
              <StaffTable searchQuery={searchQuery} roleFilter={filterRole} />
            </TabsContent>
          )}
        </Tabs>

        <AddStaffDialog
          open={isAddDialogOpen}
          onOpenChange={setIsAddDialogOpen}
        />

        <Dialog open={isImportDialogOpen} onOpenChange={setIsImportDialogOpen}>
          <DialogContent sx={{ maxWidth: '4xl', maxHeight: '90vh', overflowY: 'auto' }}>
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
      </Box>
    </DashboardLayout>
  );
};

export default StaffManagement;
