import { useState } from "react";
import Box from "@mui/material/Box";
import BlockIcon from "@mui/icons-material/Block";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { DataTable } from "@/components/shared/DataTable";
import AddIcon from "@mui/icons-material/Add";
import SearchIcon from "@mui/icons-material/Search";
import SchoolIcon from "@mui/icons-material/School";
import EditIcon from "@mui/icons-material/Edit";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import {
  fetchOwnerContext,
  fetchSchoolsDirectoryList,
  createSchool,
  updateSchool,
  suspendSchool,
  type SchoolDirectoryItem,
  type SchoolFormData,
} from "@/lib/api/owner";

const SchoolsDirectory = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState("");
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(searchParams.get("action") === "add");
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isSuspendDialogOpen, setIsSuspendDialogOpen] = useState(false);
  const [selectedSchool, setSelectedSchool] = useState<SchoolDirectoryItem | null>(null);
  const [formData, setFormData] = useState<SchoolFormData>({
    name: "",
    address: "",
    phone: "",
    email: "",
    school_type: "secondary",
  });

  // Get organization context for owner
  const { data: ownerContext } = useQuery({
    queryKey: ["owner-organization", user?.id],
    queryFn: async () => {
      try {
        return await fetchOwnerContext();
      } catch (error) {
        toast.error("Failed to load organization context");
        return null;
      }
    },
    enabled: !!user?.id,
  });

  const organizationId = ownerContext?.organization_id;

  // Get schools list with stats
  const { data: schoolsList, isLoading: schoolsLoading } = useQuery({
    queryKey: ["owner-schools", organizationId, searchQuery],
    queryFn: async (): Promise<SchoolDirectoryItem[]> => {
      try {
        return await fetchSchoolsDirectoryList(searchQuery || undefined);
      } catch (error) {
        toast.error("Failed to load schools directory");
        return [];
      }
    },
    enabled: !!organizationId,
  });

  // Create school mutation
  const createSchoolMutation = useMutation({
    mutationFn: async (data: SchoolFormData) => {
      if (!organizationId) throw new Error("Organization ID required");
      return await createSchool(organizationId, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["owner-schools"] });
      toast.success("School created successfully");
      setIsAddDialogOpen(false);
      setFormData({ name: "", address: "", phone: "", email: "", school_type: "secondary" });
      setSearchParams({});
    },
    onError: (error: Error) => {
      toast.error(`Failed to create school: ${error.message}`);
    },
  });

  // Update school mutation
  const updateSchoolMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<SchoolFormData> }) => {
      return await updateSchool(id, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["owner-schools"] });
      toast.success("School updated successfully");
      setIsEditDialogOpen(false);
      setSelectedSchool(null);
    },
    onError: (error: Error) => {
      toast.error(`Failed to update school: ${error.message}`);
    },
  });

  // Suspend/reactivate school mutation
  const suspendSchoolMutation = useMutation({
    mutationFn: async ({ id, suspend: isSuspend }: { id: string; suspend: boolean }) => {
      return await suspendSchool(id, isSuspend);
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["owner-schools"] });
      toast.success(`School ${variables.suspend ? "suspended" : "reactivated"} successfully`);
      setIsSuspendDialogOpen(false);
      setSelectedSchool(null);
    },
    onError: (error: Error) => {
      toast.error(`Failed to ${selectedSchool?.status === "suspended" ? "reactivate" : "suspend"} school: ${error.message}`);
    },
  });

  const handleAddSchool = () => {
    createSchoolMutation.mutate(formData);
  };

  const handleEditSchool = () => {
    if (!selectedSchool) return;
    updateSchoolMutation.mutate({ id: selectedSchool.id, data: formData });
  };

  const handleSuspendSchool = () => {
    if (!selectedSchool) return;
    const isSuspended = selectedSchool.status === "suspended";
    suspendSchoolMutation.mutate({ id: selectedSchool.id, suspend: !isSuspended });
  };

  const openEditDialog = (school: SchoolDirectoryItem) => {
    setSelectedSchool(school);
    setFormData({
      name: school.name,
      address: school.address || "",
      phone: school.phone || "",
      email: school.email || "",
      school_type: school.school_type || "secondary",
    });
    setIsEditDialogOpen(true);
  };

  const openSuspendDialog = (school: SchoolDirectoryItem) => {
    setSelectedSchool(school);
    setIsSuspendDialogOpen(true);
  };

  // Define school table columns
  const schoolColumns = [
    {
      accessorKey: "name",
      header: "School Name",
      cell: ({ row }: { row: { original: SchoolDirectoryItem } }) => (
        <Box>
          <Box component="p" sx={{ fontWeight: 500 }}>{row.original.name}</Box>
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{row.original.address || "No address"}</Box>
        </Box>
      ),
    },
    {
      accessorKey: "school_type",
      header: "Type",
      cell: ({ row }: { row: { original: SchoolDirectoryItem } }) => (
        <Badge variant="outline">{row.original.school_type || "N/A"}</Badge>
      ),
    },
    {
      accessorKey: "principal_name",
      header: "Principal",
      cell: ({ row }: { row: { original: SchoolDirectoryItem } }) =>
        row.original.principal_name || (
          <Button
            variant="link"
            size="sm"
            sx={{ height: 'auto', p: 0 }}
            onClick={() => navigate(`/owner/assign-principals?school=${row.original.id}`)}
          >
            Assign Principal
          </Button>
        ),
    },
    {
      accessorKey: "student_count",
      header: "Students",
      cell: ({ row }: { row: { original: SchoolDirectoryItem } }) => (
        <Box component="span" sx={{ fontWeight: 500 }}>{row.original.student_count}</Box>
      ),
    },
    {
      accessorKey: "staff_count",
      header: "Staff",
      cell: ({ row }: { row: { original: SchoolDirectoryItem } }) => (
        <Box component="span" sx={{ fontWeight: 500 }}>{row.original.staff_count}</Box>
      ),
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }: { row: { original: SchoolDirectoryItem } }) => {
        const status = row.original.status || "active";
        return (
          <Badge
            variant={status === "active" ? "default" : status === "suspended" ? "destructive" : "secondary"}
          >
            {status === "active" ? (
              <>
                <CheckCircleIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
                Active
              </>
            ) : status === "suspended" ? (
              <>
                <ErrorIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
                Suspended
              </>
            ) : (
              status
            )}
          </Badge>
        );
      },
    },
    {
      id: "actions",
      header: "Actions",
      cell: ({ row }: { row: { original: SchoolDirectoryItem } }) => (
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => openEditDialog(row.original)}
          >
            <EditIcon sx={{ height: 16, width: 16 }} />
          </Button>
          {(row.original.status || "active") === "active" ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => openSuspendDialog(row.original)}
              sx={{ color: 'error.main', '&:hover': { color: 'error.dark' } }}
            >
              <BlockIcon sx={{ height: 16, width: 16 }} />
            </Button>
          ) : (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => openSuspendDialog(row.original)}
              sx={{ color: 'success.main', '&:hover': { color: 'success.dark' } }}
            >
              <CheckCircleIcon sx={{ height: 16, width: 16 }} />
            </Button>
          )}
        </Box>
      ),
    },
  ];

  if (schoolsLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <LoadingSpinner />
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Box>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Schools Directory</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Manage schools in your network
          </Box>
        </Box>
        <Button onClick={() => setIsAddDialogOpen(true)}>
          <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
          Add School
        </Button>
      </Box>

      {/* Search */}
      <Box sx={{ position: 'relative' }}>
        <SearchIcon sx={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', height: 16, width: 16, color: 'text.secondary' }} />
        <Input
          placeholder="Search schools..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          sx={{ pl: 5 }}
        />
      </Box>

      {/* Schools Table */}
      {schoolsList && schoolsList.length > 0 ? (
        <Card>
          <CardContent sx={{ p: 0 }}>
            <DataTable
              columns={schoolColumns}
              data={schoolsList}
              searchKey="name"
            />
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent sx={{ py: 6, textAlign: 'center', color: 'text.secondary' }}>
            <SchoolIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
            <p>No schools in your network yet</p>
            <Button
              variant="outline"
              sx={{ mt: 2 }}
              onClick={() => setIsAddDialogOpen(true)}
            >
              <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
              Add Your First School
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Add School Dialog */}
      <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add New School</DialogTitle>
            <DialogDescription>
              Add a new school to your network
            </DialogDescription>
          </DialogHeader>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box>
              <Label htmlFor="name">School Name *</Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="Green Valley High School"
              />
            </Box>
            <Box>
              <Label htmlFor="address">Address</Label>
              <Textarea
                id="address"
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                placeholder="123 Main Street, Nairobi"
              />
            </Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
              <Box>
                <Label htmlFor="phone">Phone</Label>
                <Input
                  id="phone"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  placeholder="+254 700 000 000"
                />
              </Box>
              <Box>
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="info@school.edu"
                />
              </Box>
            </Box>
            <Box>
              <Label htmlFor="school_type">School Type *</Label>
              <Select
                value={formData.school_type}
                onValueChange={(value) => setFormData({ ...formData, school_type: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select school type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="primary">Primary</SelectItem>
                  <SelectItem value="secondary">Secondary</SelectItem>
                  <SelectItem value="tvet">TVET</SelectItem>
                  <SelectItem value="university">University</SelectItem>
                </SelectContent>
              </Select>
            </Box>
          </Box>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsAddDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleAddSchool}
              disabled={!formData.name || createSchoolMutation.isPending}
            >
              {createSchoolMutation.isPending ? "Creating..." : "Create School"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit School Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit School</DialogTitle>
            <DialogDescription>
              Update school information
            </DialogDescription>
          </DialogHeader>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box>
              <Label htmlFor="edit-name">School Name *</Label>
              <Input
                id="edit-name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              />
            </Box>
            <Box>
              <Label htmlFor="edit-address">Address</Label>
              <Textarea
                id="edit-address"
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
              />
            </Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
              <Box>
                <Label htmlFor="edit-phone">Phone</Label>
                <Input
                  id="edit-phone"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                />
              </Box>
              <Box>
                <Label htmlFor="edit-email">Email</Label>
                <Input
                  id="edit-email"
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                />
              </Box>
            </Box>
            <Box>
              <Label htmlFor="edit-school_type">School Type *</Label>
              <Select
                value={formData.school_type}
                onValueChange={(value) => setFormData({ ...formData, school_type: value })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="primary">Primary</SelectItem>
                  <SelectItem value="secondary">Secondary</SelectItem>
                  <SelectItem value="tvet">TVET</SelectItem>
                  <SelectItem value="university">University</SelectItem>
                </SelectContent>
              </Select>
            </Box>
          </Box>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEditDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleEditSchool}
              disabled={!formData.name || updateSchoolMutation.isPending}
            >
              {updateSchoolMutation.isPending ? "Updating..." : "Update School"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Suspend/Reactivate Dialog */}
      <Dialog open={isSuspendDialogOpen} onOpenChange={setIsSuspendDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {selectedSchool?.status === "suspended" ? "Reactivate School" : "Suspend School"}
            </DialogTitle>
            <DialogDescription>
              {selectedSchool?.status === "suspended"
                ? `Are you sure you want to reactivate ${selectedSchool.name}?`
                : `Are you sure you want to suspend ${selectedSchool?.name}? This will prevent access to the school's data.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsSuspendDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleSuspendSchool}
              variant={selectedSchool?.status === "suspended" ? "default" : "destructive"}
              disabled={suspendSchoolMutation.isPending}
            >
              {suspendSchoolMutation.isPending
                ? "Processing..."
                : selectedSchool?.status === "suspended"
                  ? "Reactivate"
                  : "Suspend"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Box>
  );
};

export default SchoolsDirectory;
