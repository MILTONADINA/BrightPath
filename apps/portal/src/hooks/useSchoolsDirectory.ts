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
  const { data: ownerContext } = useQuery({
    queryKey: ["owner-organization", user?.id],
    queryFn: async () => {
      try {
        return await fetchOwnerContext();
      } catch {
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
      } catch {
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

  return {
    searchQuery,
    setSearchQuery,
    schoolsList,
    schoolsLoading,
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
