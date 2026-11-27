import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import {
  fetchOwnerContext,
  fetchSchoolsDirectoryList,
  createSchool,
  updateSchool,
  suspendSchool,
  type SchoolDirectoryItem,
  type SchoolFormData,
} from "@/lib/api/owner";
import { isInstitutionLevel } from "@/lib/constants/institution-levels";

const emptyFormData: SchoolFormData = {
  name: "",
  address: "",
  phone: "",
  email: "",
  school_type: "secondary",
};

export function useSchoolsDirectory() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState("");
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(searchParams.get("action") === "add");
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isSuspendDialogOpen, setIsSuspendDialogOpen] = useState(false);
  const [selectedSchool, setSelectedSchool] = useState<SchoolDirectoryItem | null>(null);
  const [formData, setFormData] = useState<SchoolFormData>({ ...emptyFormData });

  // Get organization context for owner
  const { data: ownerContext, error: contextError, refetch: refetchContext } = useQuery({
    queryKey: ["owner-organization", user?.id],
    queryFn: fetchOwnerContext,
    enabled: !!user?.id,
  });

  const organizationId = ownerContext?.organization_id;

  // Get schools list with stats
  const { data: schoolsList, isLoading: schoolsLoading, error: schoolsError, refetch: refetchSchools } = useQuery({
    queryKey: ["owner-schools", organizationId, searchQuery],
    queryFn: async (): Promise<SchoolDirectoryItem[]> =>
      fetchSchoolsDirectoryList(searchQuery || undefined),
    enabled: !!organizationId,
  });

  // Create school mutation
  const createSchoolMutation = useMutation({
    mutationFn: async (data: SchoolFormData) => {
      if (!organizationId) throw new Error("Organization ID required");
      return await createSchool(organizationId, data);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["owner-schools"] });
      toast.success("School created successfully");
      setIsAddDialogOpen(false);
      setFormData({ ...emptyFormData });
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
      void queryClient.invalidateQueries({ queryKey: ["owner-schools"] });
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
      void queryClient.invalidateQueries({ queryKey: ["owner-schools"] });
      toast.success(`School ${variables.suspend ? "suspended" : "reactivated"} successfully`);
      setIsSuspendDialogOpen(false);
      setSelectedSchool(null);
    },
    onError: (error: Error) => {
      toast.error(`Failed to ${selectedSchool?.status === "suspended" ? "reactivate" : "suspend"} school: ${error.message}`);
    },
  });

  const handleAddSchool = () => {
    // A new school leaf needs its institution level (schools.level).
    if (!isInstitutionLevel(formData.level)) {
      toast.error("Please select the institution level");
      return;
    }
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
      school_type: school.school_type ?? "",
    });
    setIsEditDialogOpen(true);
  };

  const openSuspendDialog = (school: SchoolDirectoryItem) => {
    setSelectedSchool(school);
    setIsSuspendDialogOpen(true);
  };

  return {
    searchQuery,
    setSearchQuery,
    schoolsList,
    schoolsLoading,
    // A rejected read is not an empty directory (INV-TRUTH-001).
    schoolsError: contextError || schoolsError,
    refetchSchools: () => {
      void refetchContext();
      void refetchSchools();
    },
    isAddDialogOpen,
    setIsAddDialogOpen,
    isEditDialogOpen,
    setIsEditDialogOpen,
    isSuspendDialogOpen,
    setIsSuspendDialogOpen,
    selectedSchool,
    formData,
    setFormData,
    createSchoolMutation,
    updateSchoolMutation,
    suspendSchoolMutation,
    handleAddSchool,
    handleEditSchool,
    handleSuspendSchool,
    openEditDialog,
    openSuspendDialog,
  };
}
