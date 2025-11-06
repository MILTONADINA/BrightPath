import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Search, Edit, Trash2, User, Mail, Phone } from "lucide-react";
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
import { useStaff, useDeleteStaff } from "@/hooks/useStaff";
import { useDepartments } from "@/hooks/useStaff";
import { CreateStaffDialog } from "./StaffDialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import type { StaffMember } from "@/types/common";

interface StaffDirectoryTabProps {
  initialRoleFilter?: string;
}

export function StaffDirectoryTab({ initialRoleFilter = "all" }: StaffDirectoryTabProps = {}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>(initialRoleFilter);
  const [departmentFilter, setDepartmentFilter] = useState<string>("all");
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState<StaffMember | null>(null);
  const [deleteConfirmation, setDeleteConfirmation] = useState<{ open: boolean; id: string | null }>({ open: false, id: null });

  const { data: allStaff, isLoading } = useStaff();
  const { data: departments } = useDepartments();
  const deleteMutation = useDeleteStaff();

  // Update local filter when prop changes
  useState(() => {
    setRoleFilter(initialRoleFilter);
  });

  const staff = allStaff?.filter((member) => {
    const matchesSearch = searchQuery === "" ||
      member.profiles?.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      member.employee_number.toLowerCase().includes(searchQuery.toLowerCase());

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
      member.departments?.some(d => d.department_name === departmentFilter);
    return matchesSearch && matchesRole && matchesDepartment;
  });

  const handleEdit = (staff: unknown) => {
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

  const getRoleColor = (role: string) => {
    switch (role) {
      case "teacher":
        return "default";
      case "admin":
        return "destructive";
      case "principal":
        return "secondary";
      case "support":
        return "outline";
      default:
        return "secondary";
    }
  };

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Staff Directory</CardTitle>
            <Button onClick={() => {
              setEditingStaff(null);
              setIsCreateDialogOpen(true);
            }}>
              <Plus className="mr-2 h-4 w-4" />
              Add Staff Member
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Filters */}
          <div className="flex gap-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
                <Input
                  placeholder="Search by name, email, or employee ID..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
            <Select value={roleFilter} onValueChange={setRoleFilter}>
              <SelectTrigger className="w-[150px]" aria-label="Filter by role">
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
              <SelectTrigger className="w-[150px]" aria-label="Filter by department">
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
          </div>

          {/* Staff Table */}
          {isLoading ? (
            <div>Loading staff...</div>
          ) : !staff || staff.length === 0 ? (
            <div className="text-center py-12 border-2 border-dashed rounded-lg">
              <User className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground mb-4">
                No staff members found. Add your first staff member to get started.
              </p>
              <Button onClick={() => setIsCreateDialogOpen(true)}>
                <Plus className="mr-2 h-4 w-4" />
                Add Staff Member
              </Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Staff Member</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead>Courses</TableHead>
                  <TableHead>Schedule</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {staff.map((member) => (
                  <TableRow key={member.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar className="h-10 w-10">
                          <AvatarFallback>
                            {getInitials(member.profiles?.full_name || "N/A")}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="font-medium">{member.profiles?.full_name || "N/A"}</p>
                          <p className="text-sm text-muted-foreground">
                            ID: {member.employee_number}
                          </p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {member.departments && member.departments.length > 0 ? (
                          member.departments.map((dept, idx) => (
                            <Badge
                              key={idx}
                              variant={dept.is_primary ? "default" : "outline"}
                            >
                              {dept.department_name}
                              {dept.is_primary && " (Primary)"}
                            </Badge>
                          ))
                        ) : (
                          <Badge variant="outline">N/A</Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      {member.departments && member.departments.length > 0
                        ? member.departments.map(d => d.department_name).join(", ")
                        : "N/A"}
                    </TableCell>
                    <TableCell>
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 text-sm">
                          <Mail className="h-3 w-3" />
                          {member.profiles?.email || "N/A"}
                        </div>
                        {member.profiles?.phone && (
                          <div className="flex items-center gap-2 text-sm text-muted-foreground">
                            <Phone className="h-3 w-3" />
                            {member.profiles.phone}
                          </div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">
                        {member._count?.timetable_slots || 0} classes
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">
                        {member._count?.timetable_slots || 0} periods
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleEdit(member)}
                          aria-label="Edit staff member"
                        >
                          <Edit className="h-4 w-4" aria-hidden="true" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(member.id)}
                          aria-label="Delete staff member"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </Button>
                      </div>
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
        staff={editingStaff}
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
