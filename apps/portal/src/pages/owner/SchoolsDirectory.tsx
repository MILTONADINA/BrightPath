import Box from "@mui/material/Box";
import BlockIcon from "@mui/icons-material/Block";
import { useNavigate } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { ErrorState } from "@/components/shared/ErrorState";
import { DataTable } from "@/components/shared/DataTable";
import AddIcon from "@mui/icons-material/Add";
import SearchIcon from "@mui/icons-material/Search";
import SchoolIcon from "@mui/icons-material/School";
import EditIcon from "@mui/icons-material/Edit";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import { type SchoolDirectoryItem } from "@/lib/api/owner";
import { useSchoolsDirectory } from "@/hooks/useSchoolsDirectory";
import { InstitutionLevelSelect } from "@/components/institution/InstitutionLevelSelect";
import { isInstitutionLevel } from "@/lib/constants/institution-levels";

const SchoolsDirectory = () => {
  const navigate = useNavigate();
  const {
    searchQuery, setSearchQuery,
    schoolsList, schoolsLoading, schoolsError, refetchSchools,
    isAddDialogOpen, setIsAddDialogOpen,
    isEditDialogOpen, setIsEditDialogOpen,
    isSuspendDialogOpen, setIsSuspendDialogOpen,
    selectedSchool,
    formData, setFormData,
    createSchoolMutation, updateSchoolMutation, suspendSchoolMutation,
    handleAddSchool, handleEditSchool, handleSuspendSchool,
    openEditDialog, openSuspendDialog,
  } = useSchoolsDirectory();

  // Define school table columns
  const schoolColumns = [
    {
      key: "name",
      header: "School Name",
      render: (school: SchoolDirectoryItem) => (
        <Box>
          <Box component="p" sx={{ fontWeight: 500 }}>{school.name}</Box>
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{school.address || "No address"}</Box>
        </Box>
      ),
    },
    {
      key: "school_type",
      header: "Type",
      render: (school: SchoolDirectoryItem) => (
        <Badge variant="outline">{school.school_type || "N/A"}</Badge>
      ),
    },
    {
      key: "principal_name",
      header: "Principal",
      render: (school: SchoolDirectoryItem) =>
        school.principal_name || (
          <Button
            variant="link"
            size="sm"
            sx={{ height: 'auto', p: 0 }}
            onClick={() => { void navigate(`/owner/assign-principals?school=${school.id}`); /* void: router navigation does not reject unhandled */ }}
          >
            Assign Principal
          </Button>
        ),
    },
    {
      key: "student_count",
      header: "Students",
      render: (school: SchoolDirectoryItem) => (
        <Box component="span" sx={{ fontWeight: 500 }}>{school.student_count}</Box>
      ),
    },
    {
      key: "staff_count",
      header: "Staff",
      render: (school: SchoolDirectoryItem) => (
        <Box component="span" sx={{ fontWeight: 500 }}>{school.staff_count}</Box>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (school: SchoolDirectoryItem) => {
        const status = school.status || "active";
        return (
          <Badge variant={status === "active" ? "default" : status === "suspended" ? "destructive" : "secondary"}>
            {status === "active" ? (
              <><CheckCircleIcon sx={{ height: 12, width: 12, mr: 0.5 }} />Active</>
            ) : status === "suspended" ? (
              <><ErrorIcon sx={{ height: 12, width: 12, mr: 0.5 }} />Suspended</>
            ) : (
              status
            )}
          </Badge>
        );
      },
    },
    {
      key: "actions",
      header: "Actions",
      render: (school: SchoolDirectoryItem) => (
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button aria-label={`Edit ${school.name}`} variant="ghost" size="sm" onClick={() => openEditDialog(school)}>
            <EditIcon sx={{ height: 16, width: 16 }} />
          </Button>
          {(school.status || "active") === "active" ? (
            <Button aria-label={`Suspend ${school.name}`} variant="ghost" size="sm" onClick={() => openSuspendDialog(school)}
              sx={{ color: 'error.main', '&:hover': { color: 'error.dark' } }}>
              <BlockIcon sx={{ height: 16, width: 16 }} />
            </Button>
          ) : (
            <Button aria-label={`Reactivate ${school.name}`} variant="ghost" size="sm" onClick={() => openSuspendDialog(school)}
              sx={{ color: 'success.main', '&:hover': { color: 'success.dark' } }}>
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

  if (schoolsError) {
    return <ErrorState error={schoolsError} retry={refetchSchools} />;
  }

  const schoolFormFields = (idPrefix: string) => (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Box>
        <Label htmlFor={`${idPrefix}-name`}>School Name *</Label>
        <Input id={`${idPrefix}-name`} value={formData.name}
          onChange={(e) => setFormData({ ...formData, name: e.target.value })}
          placeholder="Green Valley High School" />
      </Box>
      <Box>
        <Label htmlFor={`${idPrefix}-address`}>Address</Label>
        <Textarea id={`${idPrefix}-address`} value={formData.address}
          onChange={(e) => setFormData({ ...formData, address: e.target.value })}
          placeholder="123 Main Street, Nairobi" />
      </Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
        <Box>
          <Label htmlFor={`${idPrefix}-phone`}>Phone</Label>
          <Input id={`${idPrefix}-phone`} value={formData.phone}
            onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
            placeholder="+254 700 000 000" />
        </Box>
        <Box>
          <Label htmlFor={`${idPrefix}-email`}>Email</Label>
          <Input id={`${idPrefix}-email`} type="email" value={formData.email}
            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
            placeholder="info@school.edu" />
        </Box>
      </Box>
      <Box>
        <Label htmlFor={`${idPrefix}-school_type`}>School Type *</Label>
        <Select value={formData.school_type}
          onValueChange={(value) => setFormData({ ...formData, school_type: value })}>
          <SelectTrigger><SelectValue placeholder="Select school type" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="primary">Primary</SelectItem>
            <SelectItem value="secondary">Secondary</SelectItem>
            <SelectItem value="tvet">TVET</SelectItem>
            <SelectItem value="university">University</SelectItem>
          </SelectContent>
        </Select>
      </Box>
      {idPrefix === "add" && (
        <InstitutionLevelSelect id="add-level" value={isInstitutionLevel(formData.level) ? formData.level : ""}
          onChange={(level) => setFormData({ ...formData, level })} />
      )}
    </Box>
  );

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Box>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Schools Directory</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>Manage schools in your network</Box>
        </Box>
        <Button onClick={() => setIsAddDialogOpen(true)}>
          <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />Add School
        </Button>
      </Box>

      {/* Search */}
      <Box sx={{ position: 'relative' }}>
        <SearchIcon sx={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', height: 16, width: 16, color: 'text.secondary' }} />
        <Input placeholder="Search schools..." value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)} sx={{ pl: 5 }} />
      </Box>

      {/* Schools Table */}
      {schoolsList && schoolsList.length > 0 ? (
        <Card>
          <CardContent sx={{ p: 0 }}>
            <DataTable columns={schoolColumns} data={schoolsList} />
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent sx={{ py: 6, textAlign: 'center', color: 'text.secondary' }}>
            <SchoolIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
            <p>No schools in your network yet</p>
            <Button variant="outline" sx={{ mt: 2 }} onClick={() => setIsAddDialogOpen(true)}>
              <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />Add Your First School
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Add School Dialog */}
      <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add New School</DialogTitle>
            <DialogDescription>Add a new school to your network</DialogDescription>
          </DialogHeader>
          {schoolFormFields("add")}
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsAddDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleAddSchool} disabled={!formData.name || !isInstitutionLevel(formData.level) || createSchoolMutation.isPending}>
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
            <DialogDescription>Update school information</DialogDescription>
          </DialogHeader>
          {schoolFormFields("edit")}
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEditDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleEditSchool} disabled={!formData.name || updateSchoolMutation.isPending}>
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
            <Button variant="outline" onClick={() => setIsSuspendDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSuspendSchool}
              variant={selectedSchool?.status === "suspended" ? "default" : "destructive"}
              disabled={suspendSchoolMutation.isPending}>
              {suspendSchoolMutation.isPending
                ? "Processing..."
                : selectedSchool?.status === "suspended" ? "Reactivate" : "Suspend"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Box>
  );
};

export default SchoolsDirectory;
