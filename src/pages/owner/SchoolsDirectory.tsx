import { useState } from "react";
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
        <div>
          <p className="font-medium">{row.original.name}</p>
          <p className="text-xs text-muted-foreground">{row.original.address || "No address"}</p>
        </div>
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
            className="h-auto p-0"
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
        <span className="font-medium">{row.original.student_count}</span>
      ),
    },
    {
      accessorKey: "staff_count",
      header: "Staff",
      cell: ({ row }: { row: { original: SchoolDirectoryItem } }) => (
        <span className="font-medium">{row.original.staff_count}</span>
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
                <CheckCircleIcon className="h-3 w-3 mr-1" />
                Active
              </>
            ) : status === "suspended" ? (
              <>
                <ErrorIcon className="h-3 w-3 mr-1" />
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
        <div className="flex gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => openEditDialog(row.original)}
          >
            <EditIcon className="h-4 w-4" />
          </Button>
          {(row.original.status || "active") === "active" ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => openSuspendDialog(row.original)}
              className="text-destructive hover:text-destructive"
            >
              <BlockIcon className="h-4 w-4" />
            </Button>
          ) : (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => openSuspendDialog(row.original)}
              className="text-green-600 hover:text-green-700"
            >
              <CheckCircleIcon className="h-4 w-4" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  if (schoolsLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <LoadingSpinner />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Schools Directory</h1>
          <p className="text-muted-foreground">
            Manage schools in your network
          </p>
        </div>
        <Button onClick={() => setIsAddDialogOpen(true)}>
          <AddIcon className="mr-2 h-4 w-4" />
          Add School
        </Button>
      </div>

      {/* Search */}
      <div className="relative">
        <SearchIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search schools..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-10"
        />
      </div>

      {/* Schools Table */}
      {schoolsList && schoolsList.length > 0 ? (
        <Card>
          <CardContent className="p-0">
            <DataTable
              columns={schoolColumns}
              data={schoolsList}
              searchKey="name"
            />
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            <SchoolIcon className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p>No schools in your network yet</p>
            <Button
              variant="outline"
              className="mt-4"
              onClick={() => setIsAddDialogOpen(true)}
            >
              <AddIcon className="h-4 w-4 mr-2" />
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
          <div className="space-y-4">
            <div>
              <Label htmlFor="name">School Name *</Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="Green Valley High School"
              />
            </div>
            <div>
              <Label htmlFor="address">Address</Label>
              <Textarea
                id="address"
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                placeholder="123 Main Street, Nairobi"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="phone">Phone</Label>
                <Input
                  id="phone"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  placeholder="+254 700 000 000"
                />
              </div>
              <div>
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="info@school.edu"
                />
              </div>
            </div>
            <div>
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
            </div>
          </div>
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
          <div className="space-y-4">
            <div>
              <Label htmlFor="edit-name">School Name *</Label>
              <Input
                id="edit-name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="edit-address">Address</Label>
              <Textarea
                id="edit-address"
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="edit-phone">Phone</Label>
                <Input
                  id="edit-phone"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="edit-email">Email</Label>
                <Input
                  id="edit-email"
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                />
              </div>
            </div>
            <div>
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
            </div>
          </div>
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
    </div>
  );
};

export default SchoolsDirectory;
