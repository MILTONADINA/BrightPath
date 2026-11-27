import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import BusinessIcon from "@mui/icons-material/Business";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/useToast";
import { useNavigate } from "react-router-dom";
import { fetchOwnerInstitutions, createSchool, fetchOwnerOrganization } from "@/lib/api/owner";
import Box from "@mui/material/Box";
import { InstitutionLevelSelect } from "@/components/institution/InstitutionLevelSelect";
import type { InstitutionLevel } from "@/lib/constants/institution-levels";

export default function NetworkInstitutions() {
  const [open, setOpen] = useState(false);
  const [formData, setFormData] = useState<{ name: string; type: string; level: InstitutionLevel | "" }>({
    name: "",
    type: "",
    level: "",
  });
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  // Fetch organization to get organizationId for creating schools
  const { data: organization } = useQuery({
    queryKey: ["owner-organization"],
    queryFn: fetchOwnerOrganization,
  });

  // Fetch institutions using the API layer
  const { data: institutions } = useQuery({
    queryKey: ["owner-institutions"],
    queryFn: fetchOwnerInstitutions,
  });

  // Create school mutation using the API layer
  const createInstitution = useMutation({
    mutationFn: async (data: typeof formData) => {
      if (!organization?.id) {
        throw new Error("Organization not found");
      }
      return createSchool(organization.id, {
        name: data.name.trim(),
        school_type: data.type,
        level: data.level,
        address: "",
        phone: "",
        email: "",
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["owner-institutions"] });
      void queryClient.invalidateQueries({ queryKey: ["owner-organization"] });
      toast({ title: "Institution created successfully" });
      setOpen(false);
      setFormData({ name: "", type: "", level: "" });
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to create institution",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <Button
            variant="ghost"
            onClick={() => { void navigate(-1); /* void: router navigation does not reject unhandled */ }}
            sx={{ mb: 2 }}
          >
            <ArrowBackIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Back
          </Button>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Institutions</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>Manage your network institutions</Box>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button>
              <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Add Institution
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create New Institution</DialogTitle>
            </DialogHeader>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <div>
                <Label htmlFor="name">Institution Name</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="type">Type</Label>
                <Select
                  value={formData.type}
                  onValueChange={(value) => setFormData({ ...formData, type: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="primary">Primary School</SelectItem>
                    <SelectItem value="secondary">Secondary School</SelectItem>
                    <SelectItem value="university">University</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <InstitutionLevelSelect
                id="level"
                value={formData.level}
                onChange={(level) => setFormData({ ...formData, level })}
              />
              <Button
                onClick={() => createInstitution.mutate(formData)}
                disabled={createInstitution.isPending || formData.level === ""}
              >
                Create Institution
              </Button>
            </Box>
          </DialogContent>
        </Dialog>
      </Box>

      <Box sx={{ gridTemplateColumns: { lg: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
        {institutions?.map((institution) => (
          <Card key={institution.id}>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <BusinessIcon sx={{ height: 20, width: 20 }} />
                {institution.name}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, fontSize: '0.875rem' }}>
                <div>
                  <Box component="span" sx={{ color: 'text.secondary' }}>Type:</Box>{" "}
                  <Box component="span" sx={{ fontWeight: 500 }}>{institution.status}</Box>
                </div>
                <div>
                  <Box component="span" sx={{ color: 'text.secondary' }}>Schools:</Box>{" "}
                  <Box component="span" sx={{ fontWeight: 500 }}>{institution.school_count || 0}</Box>
                </div>
                <div>
                  <Box component="span" sx={{ color: 'text.secondary' }}>Students:</Box>{" "}
                  <Box component="span" sx={{ fontWeight: 500 }}>{institution.student_count || 0}</Box>
                </div>
              </Box>
            </CardContent>
          </Card>
        ))}
      </Box>
    </Box>
  );
}
