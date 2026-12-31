import { useState, useEffect } from "react";
import AddIcon from "@mui/icons-material/Add";
import PersonIcon from "@mui/icons-material/Person";
import SearchIcon from "@mui/icons-material/Search";
import Pagination from "@mui/material/Pagination";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useStaffPage } from "@/hooks/queries/useStaff";
import { CreateStaffDialog } from "./StaffDialog";
import { HireExistingMemberDialog } from "./HireExistingMemberDialog";
import { useIsOperationAdmitted } from "@/components/navigation/capability-projection/useCapabilityProjection";
import { useAuth } from "@/contexts/AuthContext";
import type { Staff } from "@/lib/api/staff";
import { Box } from "@mui/material";
import { StaffDirectoryRow } from "./StaffDirectoryRow";
import { ErrorState } from "@/components/shared/ErrorState";

const PAGE_SIZE = 25;
/** The school administrator's role-grant operation; it only shows the button. */
const HIRE_ENTRY_OPERATION = "BP-GRANT-ISSUE-001";

function supportedRoleFilter(value: string): "all" | "teacher" | "non_teaching" {
  if (value === "teacher") return "teacher";
  // INV-TRUTH-002: only the backend's real teaching/non-teaching split may be
  // selected; "admin" and "support" have no applied-schema classification.
  if (value === "non_teaching") {
    return "non_teaching";
  }
  return "all";
}

interface StaffDirectoryTabProps {
  initialRoleFilter?: string;
  createDialogRequest?: number;
}

export function StaffDirectoryTab({
  initialRoleFilter = "all",
  createDialogRequest = 0,
}: StaffDirectoryTabProps = {}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState(supportedRoleFilter(initialRoleFilter));
  const [page, setPage] = useState(1);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isHireDialogOpen, setIsHireDialogOpen] = useState(false);
  const schoolId = useAuth().getCurrentOrganizationId();
  const canHire = useIsOperationAdmitted(HIRE_ENTRY_OPERATION) && Boolean(schoolId);
  const [editingStaff, setEditingStaff] = useState<Staff | null>(null);
  const normalizedSearch = searchQuery.trim();
  const { data: staffPage, isLoading, error, refetch } = useStaffPage({
    page,
    limit: PAGE_SIZE,
    search: normalizedSearch || undefined,
    isTeachingStaff:
      roleFilter === "teacher"
        ? true
        : roleFilter === "non_teaching"
          ? false
          : undefined,
  });
  const staff = staffPage?.data ?? [];
  const totalPages = Math.max(
    1,
    Math.ceil((staffPage?.meta.total ?? 0) / (staffPage?.meta.limit || PAGE_SIZE)),
  );

  // Update local filter when prop changes
  useEffect(() => {
    setRoleFilter(supportedRoleFilter(initialRoleFilter));
  }, [initialRoleFilter]);

  useEffect(() => {
    setPage(1);
  }, [normalizedSearch, roleFilter]);

  useEffect(() => {
    if (createDialogRequest > 0) setIsHireDialogOpen(true);
  }, [createDialogRequest]);

  const handleEdit = (staff: Staff) => {
    setEditingStaff(staff);
    setIsEditDialogOpen(true);
  };

  return (
    <>
      <Card>
        <CardHeader>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <CardTitle>Staff Directory</CardTitle>
            {canHire && (
              <Button onClick={() => setIsHireDialogOpen(true)}>
                <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
                Add Staff Member
              </Button>
            )}
          </Box>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {/* Filters */}
          <Box sx={{ display: 'flex', gap: 2 }}>
            <Box sx={{ flex: 1 }}>
              <Box sx={{ position: 'relative' }}>
                <SearchIcon sx={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'text.secondary', height: 16, width: 16 }} />
                <Input
                  placeholder="Search by name, designation, or staff number..."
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
                <SelectItem value="teacher">Teaching Staff</SelectItem>
                <SelectItem value="non_teaching">Non-teaching Staff</SelectItem>
              </SelectContent>
            </Select>
          </Box>

          {/* Staff Table */}
          {isLoading ? (
            <div>Loading staff...</div>
          ) : error ? (
            <ErrorState
              error={error}
              title="Failed to load staff"
              message="Your account may not have access to the staff directory. Retry or contact an administrator."
              retry={() => void refetch()}
            />
          ) : !staff || staff.length === 0 ? (
            <Box sx={{ textAlign: 'center', py: 6, borderRadius: 2, border: 2, borderStyle: 'dashed', borderColor: 'divider' }}>
              <PersonIcon sx={{ height: 48, width: 48, color: 'text.secondary', mx: 'auto', mb: 2 }} />
              <Box component="p" sx={{ color: 'text.secondary', mb: 2 }}>
                No staff members found. Add your first staff member to get started.
              </Box>
              {canHire && (
                <Button onClick={() => setIsHireDialogOpen(true)}>
                  <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
                  Add Staff Member
                </Button>
              )}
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
                  <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {staff.map((member) => (
                  <StaffDirectoryRow
                    key={member.id}
                    member={member}
                    onEdit={handleEdit}
                  />
                ))}
              </TableBody>
            </Table>
          )}
          {!isLoading && totalPages > 1 && (
            <Box sx={{ display: 'flex', justifyContent: 'center', pt: 2 }}>
              <Pagination
                page={page}
                count={totalPages}
                onChange={(_event, nextPage) => setPage(nextPage)}
                color="primary"
              />
            </Box>
          )}
        </CardContent>
      </Card>

      {editingStaff && (
        <CreateStaffDialog
          open={isEditDialogOpen}
          onOpenChange={(open) => {
            setIsEditDialogOpen(open);
            if (!open) setEditingStaff(null);
          }}
          staff={editingStaff}
        />
      )}

      {canHire && schoolId && (
        <HireExistingMemberDialog
          open={isHireDialogOpen}
          onOpenChange={setIsHireDialogOpen}
          schoolId={schoolId}
        />
      )}
    </>
  );
}
