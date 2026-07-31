import { useState, useEffect } from "react";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import MailIcon from "@mui/icons-material/Mail";
import PersonIcon from "@mui/icons-material/Person";
import PhoneIcon from "@mui/icons-material/Phone";
import SearchIcon from "@mui/icons-material/Search";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useStaff, useDeleteStaff, useDepartments } from "@/hooks/queries/useStaff";
import { CreateStaffDialog } from "./StaffDialog";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import type { StaffMember } from "@/types/common";
import { Box } from "@mui/material";
import { getInitials } from "./staffUtils";

interface StaffDirectoryTabProps {
  initialRoleFilter?: string;
  createDialogRequest?: number;
}

export function StaffDirectoryTab({
  initialRoleFilter = "all",
  createDialogRequest = 0,
}: StaffDirectoryTabProps = {}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>(initialRoleFilter);
  const [departmentFilter, setDepartmentFilter] = useState<string>("all");
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState<StaffMember | null>(null);
  const { data: allStaffResult, isLoading } = useStaff();
  const [deleteConfirmation, setDeleteConfirmation] = useState<{ open: boolean; id?: string }>({
    open: false,
  });
  // @ts-expect-error - Response structure mismatch in types vs runtime
  const allStaff = allStaffResult?.data || allStaffResult || [];

  const { data: departments } = useDepartments();
  const deleteMutation = useDeleteStaff();

  // Update local filter when prop changes
  useEffect(() => {
    setRoleFilter(initialRoleFilter);
  }, [initialRoleFilter]);

  useEffect(() => {
    if (createDialogRequest > 0) {
      setEditingStaff(null);
      setIsCreateDialogOpen(true);
    }
  }, [createDialogRequest]);

  const staff = allStaff?.filter((member) => {
    const matchesSearch = searchQuery === "" ||
      (member.profiles?.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) ?? false) ||
      (member.employee_number?.toLowerCase().includes(searchQuery.toLowerCase()) ?? false);

    // Get department names
    const deptNames = member.departments?.map(d => d.department_name.toLowerCase()) || [];

    // Map filter categories to department patterns
    let matchesRole = true;
    if (roleFilter !== "all") {
      if (roleFilter === "teacher") {
        matchesRole = deptNames.some(d => d.includes("teaching") || d === "academic");
      } else if (roleFilter === "admin") {
        matchesRole = deptNames.some(d => d.includes("admin"));
      } else if (roleFilter === "support") {
        // Support is everything that's not teaching or admin
        matchesRole = !deptNames.some(d => d.includes("teaching") || d === "academic" || d.includes("admin"));
      }
    }

    const matchesDepartment = departmentFilter === "all" ||
      // SelectItem value is dept.id → compare department_id, not the name.
      member.departments?.some(d => d.department_id === departmentFilter);
    return matchesSearch && matchesRole && matchesDepartment;
  });

  const handleEdit = (staff: StaffMember) => {
    setEditingStaff(staff);
    setIsCreateDialogOpen(true);
  };

  const handleDelete = async (id: string) => {
    setDeleteConfirmation({ open: true, id });
  };

  const confirmDelete = async () => {
    if (deleteConfirmation.id) {
      await deleteMutation.mutateAsync(deleteConfirmation.id);
    }
  };

  return (
    <>
      <Card>
        <CardHeader>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <CardTitle>Staff Directory</CardTitle>
            <Button onClick={() => {
              setEditingStaff(null);
              setIsCreateDialogOpen(true);
            }}>
              <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Add Staff Member
            </Button>
          </Box>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {/* Filters */}
          <Box sx={{ display: 'flex', gap: 2 }}>
            <Box sx={{ flex: 1 }}>
              <Box sx={{ position: 'relative' }}>
                <SearchIcon sx={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'text.secondary', height: 16, width: 16 }} />
                <Input
                  placeholder="Search by name, email, or employee ID..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  sx={{ pl: 5 }}
                />
              </Box>
            </Box>
            <Select value={roleFilter} onValueChange={setRoleFilter}>
              <SelectTrigger sx={{ width: '150px' }} aria-label="Filter by role">
                <SelectValue placeholder="All Roles" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Roles</SelectItem>
                <SelectItem value="teacher">Teachers</SelectItem>
                <SelectItem value="admin">Admin</SelectItem>
                <SelectItem value="principal">Principal</SelectItem>
                <SelectItem value="support">Support</SelectItem>
              </SelectContent>
            </Select>
            <Select value={departmentFilter} onValueChange={setDepartmentFilter}>
              <SelectTrigger sx={{ width: '150px' }} aria-label="Filter by department">
                <SelectValue placeholder="All Departments" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Departments</SelectItem>
                {departments?.map((dept: unknown) => (
                  <SelectItem key={dept.id} value={dept.id}>
                    {dept.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Box>

          {/* Staff Table */}
          {isLoading ? (
            <div>Loading staff...</div>
          ) : !staff || staff.length === 0 ? (
            <Box sx={{ textAlign: 'center', py: 6, borderRadius: 2, border: 2, borderStyle: 'dashed', borderColor: 'divider' }}>
              <PersonIcon sx={{ height: 48, width: 48, color: 'text.secondary', mx: 'auto', mb: 2 }} />
              <Box component="p" sx={{ color: 'text.secondary', mb: 2 }}>
                No staff members found. Add your first staff member to get started.
              </Box>
              <Button onClick={() => setIsCreateDialogOpen(true)}>
                <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
                Add Staff Member
              </Button>
            </Box>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Staff Member</TableHead>
                  <TableHead>Designation</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead>Schedule</TableHead>
                  <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {staff.map((member) => (
                  <TableRow key={member.id}>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                        <Avatar sx={{ height: 40, width: 40 }}>
                          <AvatarFallback>
                            {getInitials(member.profiles?.full_name || "N/A")}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <Box component="p" sx={{ fontWeight: 500 }}>{member.profiles?.full_name || "N/A"}</Box>
                          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                            ID: {member.employee_number}
                          </Box>
                        </div>
                      </Box>
                    </TableCell>
                    <TableCell>
                      {member.designation ? (
                        <Badge variant="default" sx={{ textTransform: 'capitalize' }}>
                          {member.designation.replace(/_/g, " ")}
                        </Badge>
                      ) : (
                        <Box component="span" sx={{ color: 'text.secondary' }}>—</Box>
                      )}
                    </TableCell>
                    <TableCell>
                      {member.employee_type ? (
                        <Badge variant="outline" sx={{ textTransform: 'capitalize' }}>
                          {member.employee_type}
                        </Badge>
                      ) : (
                        <Box component="span" sx={{ color: 'text.secondary' }}>—</Box>
                      )}
                    </TableCell>
                    <TableCell>
                      {member.departments && member.departments.length > 0
                        ? member.departments.map(d => d.department_name).join(", ")
                        : "N/A"}
                    </TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem' }}>
                          <MailIcon sx={{ height: 12, width: 12 }} />
                          {member.profiles?.email || "N/A"}
                        </Box>
                        {member.profiles?.phone && (
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
                            <PhoneIcon sx={{ height: 12, width: 12 }} />
                            {member.profiles.phone}
                          </Box>
                        )}
                      </Box>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">
                        {member._count?.timetable_entries || 0} classes
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">
                        {member._count?.timetable_entries || 0} periods
                      </Badge>
                    </TableCell>
                    <TableCell sx={{ textAlign: 'right' }}>
                      <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleEdit(member)}
                          aria-label="Edit staff member"
                        >
                          <EditIcon sx={{ height: 16, width: 16 }} aria-hidden="true" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(member.id)}
                          aria-label="Delete staff member"
                        >
                          <DeleteIcon sx={{ height: 16, width: 16 }} aria-hidden="true" />
                        </Button>
                      </Box>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <CreateStaffDialog
        open={isCreateDialogOpen}
        onOpenChange={(open) => {
          setIsCreateDialogOpen(open);
          if (!open) setEditingStaff(null);
        }}
        staff={editingStaff || undefined}
      />

      <ConfirmationDialog
        open={deleteConfirmation.open}
        onOpenChange={(open) => setDeleteConfirmation({ open, id: deleteConfirmation.id })}
        title="Delete Staff Member"
        description="Are you sure you want to delete this staff member? This will also delete their profile. This action cannot be undone."
        confirmText="Delete"
        cancelText="Cancel"
        variant="destructive"
        onConfirm={confirmDelete}
      />
    </>
  );
}
