import { useState, useCallback, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  fetchPartners,
  createPartner,
  updatePartner,
  deletePartner,
  Partner,
  CreatePartnerPayload,
  UpdatePartnerPayload,
} from "@/lib/api/tvet";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import AddIcon from "@mui/icons-material/Add";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import BusinessIcon from "@mui/icons-material/Business";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import { Box } from "@mui/material";
import { prodConsole } from "@/lib/production-logger";

// Constants
const QUERY_STALE_TIME = 5 * 60 * 1000; // 5 minutes
const DEFAULT_MAX_SLOTS = 5;
const MIN_SLOTS = 1;
const MAX_SLOTS = 100;

interface PartnerFormData {
  company_name: string;
  industry_sector: string;
  contact_person: string;
  contact_email: string;
  contact_phone: string;
  city: string;
  max_attachment_slots: number;
}

interface FormErrors {
  company_name?: string;
  contact_email?: string;
  max_attachment_slots?: string;
}

// Email validation regex
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function PartnerList() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [editingPartner, setEditingPartner] = useState<Partner | null>(null);
  const [formData, setFormData] = useState<PartnerFormData>({
    company_name: "",
    industry_sector: "",
    contact_person: "",
    contact_email: "",
    contact_phone: "",
    city: "",
    max_attachment_slots: DEFAULT_MAX_SLOTS
  });
  const [formErrors, setFormErrors] = useState<FormErrors>({});

  const tenantId = profile?.tenant_id;

  // Query: Fetch partners via backend API
  const { data: partners = [], isLoading, isError, error } = useQuery({
    queryKey: ["tvet-partners", tenantId],
    queryFn: async () => {
      if (!tenantId) return [];
      return fetchPartners();
    },
    enabled: !!tenantId,
    staleTime: QUERY_STALE_TIME,
    retry: 2
  });

  // Memoized pending delete partner for showing in dialog
  const pendingDeletePartner = useMemo(() => 
    partners?.find((p: Partner) => p.id === pendingDeleteId),
    [partners, pendingDeleteId]
  );

  // Validation function
  const validateForm = useCallback((data: PartnerFormData): FormErrors => {
    const errors: FormErrors = {};
    
    const trimmedName = data.company_name.trim();
    
    if (!trimmedName) {
      errors.company_name = "Company name is required";
    } else if (trimmedName.length < 2) {
      errors.company_name = "Company name must be at least 2 characters";
    }
    
    if (data.contact_email.trim() && !EMAIL_PATTERN.test(data.contact_email.trim())) {
      errors.contact_email = "Please enter a valid email address";
    }
    
    if (data.max_attachment_slots < MIN_SLOTS || data.max_attachment_slots > MAX_SLOTS) {
      errors.max_attachment_slots = `Slots must be between ${MIN_SLOTS} and ${MAX_SLOTS}`;
    }
    
    return errors;
  }, []);

  // Mutation: Create partner via backend API
  const createMutation = useMutation({
    mutationFn: async (data: PartnerFormData) => {
      if (!tenantId) throw new Error("No tenant context");
      
      const payload: CreatePartnerPayload = {
        company_name: data.company_name.trim(),
        industry_sector: data.industry_sector.trim() || undefined,
        contact_person: data.contact_person.trim() || undefined,
        contact_email: data.contact_email.trim() || undefined,
        contact_phone: data.contact_phone.trim() || undefined,
        city: data.city.trim() || undefined,
        max_attachment_slots: data.max_attachment_slots
      };
      
      return createPartner(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tvet-partners", tenantId] });
      toast.success("Partner added successfully");
      closeDialog();
    },
    onError: (error: Error) => {
      prodConsole.error("Error creating partner:", error);
      const message = error.message.includes("duplicate") 
        ? "A partner with this name already exists"
        : "Failed to add partner. Please try again.";
      toast.error(message);
    }
  });

  // Mutation: Update partner via backend API
  const updateMutation = useMutation({
    mutationFn: async ({ id, ...data }: PartnerFormData & { id: string }) => {
      if (!tenantId) throw new Error("No tenant context");
      
      const payload: UpdatePartnerPayload = {
        company_name: data.company_name.trim(),
        industry_sector: data.industry_sector.trim() || undefined,
        contact_person: data.contact_person.trim() || undefined,
        contact_email: data.contact_email.trim() || undefined,
        contact_phone: data.contact_phone.trim() || undefined,
        city: data.city.trim() || undefined,
        max_attachment_slots: data.max_attachment_slots
      };
      
      return updatePartner(id, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tvet-partners", tenantId] });
      toast.success("Partner updated successfully");
      closeDialog();
    },
    onError: (error: Error) => {
      prodConsole.error("Error updating partner:", error);
      const message = error.message.includes("duplicate") 
        ? "A partner with this name already exists"
        : "Failed to update partner. Please try again.";
      toast.error(message);
    }
  });

  // Mutation: Delete partner via backend API
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      if (!tenantId) throw new Error("No tenant context");
      return deletePartner(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tvet-partners", tenantId] });
      toast.success("Partner removed successfully");
      setDeleteDialogOpen(false);
      setPendingDeleteId(null);
    },
    onError: (error: Error) => {
      prodConsole.error("Error deleting partner:", error);
      const message = error.message.includes("placements")
        ? "Cannot remove partner with active attachments. End attachments first."
        : "Failed to remove partner. Please try again.";
      toast.error(message);
    }
  });

  // Handlers
  const resetForm = useCallback(() => {
    setFormData({
      company_name: "",
      industry_sector: "",
      contact_person: "",
      contact_email: "",
      contact_phone: "",
      city: "",
      max_attachment_slots: DEFAULT_MAX_SLOTS
    });
    setFormErrors({});
  }, []);

  const closeDialog = useCallback(() => {
    setIsDialogOpen(false);
    setEditingPartner(null);
    resetForm();
  }, [resetForm]);

  const handleSubmit = useCallback((e: React.FormEvent) => {
    e.preventDefault();
    
    const errors = validateForm(formData);
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }
    
    setFormErrors({});
    
    if (editingPartner) {
      updateMutation.mutate({ id: editingPartner.id, ...formData });
    } else {
      createMutation.mutate(formData);
    }
  }, [formData, editingPartner, validateForm, createMutation, updateMutation]);

  const handleDeleteClick = useCallback((id: string) => {
    setPendingDeleteId(id);
    setDeleteDialogOpen(true);
  }, []);

  const confirmDelete = useCallback(() => {
    if (pendingDeleteId) {
      deleteMutation.mutate(pendingDeleteId);
    }
  }, [pendingDeleteId, deleteMutation]);

  const openEdit = useCallback((partner: Partner) => {
    setEditingPartner(partner);
    setFormData({
      company_name: partner.company_name,
      industry_sector: partner.industry_sector || "",
      contact_person: partner.contact_person || "",
      contact_email: partner.contact_email || "",
      contact_phone: partner.contact_phone || "",
      city: partner.city || "",
      max_attachment_slots: partner.max_attachment_slots || DEFAULT_MAX_SLOTS
    });
    setFormErrors({});
    setIsDialogOpen(true);
  }, []);

  const openCreate = useCallback(() => {
    setEditingPartner(null);
    resetForm();
  }, [resetForm]);

  const handleInputChange = useCallback((field: keyof PartnerFormData, value: string | number) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (formErrors[field as keyof FormErrors]) {
      setFormErrors(prev => ({ ...prev, [field]: undefined }));
    }
  }, [formErrors]);

  // Loading state
  if (isLoading) {
    return (
      <Card>
        <CardContent sx={{ py: 4 }}>
          <Box sx={{ textAlign: 'center', color: 'text.secondary' }}>Loading partners...</Box>
        </CardContent>
      </Card>
    );
  }

  // Error state
  if (isError) {
    return (
      <Card>
        <CardContent sx={{ py: 4 }}>
          <Alert variant="destructive">
            <ErrorOutlineIcon sx={{ height: 16, width: 16 }} />
            <AlertDescription>
              Failed to load partners: {error instanceof Error ? error.message : "Unknown error"}
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    );
  }

  const isMutating = createMutation.isPending || updateMutation.isPending;

  return (
    <Card>
      <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <BusinessIcon sx={{ height: 20, width: 20 }} />
          Industry Partners
        </CardTitle>
        <Dialog open={isDialogOpen} onOpenChange={(open) => { if (!open) closeDialog(); else setIsDialogOpen(true); }}>
          <DialogTrigger asChild>
            <Button onClick={openCreate}>
              <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
              Add Partner
            </Button>
          </DialogTrigger>
          <DialogContent sx={{ maxWidth: 'lg' }}>
            <DialogHeader>
              <DialogTitle>{editingPartner ? "Edit Partner" : "Add Industry Partner"}</DialogTitle>
            </DialogHeader>
            <Box component="form" onSubmit={handleSubmit} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, gridColumn: 'span 2' }}>
                  <Label htmlFor="partner-name">Company Name</Label>
                  <Input 
                    id="partner-name" 
                    value={formData.company_name} 
                    onChange={e => handleInputChange("company_name", e.target.value)}
                    placeholder="e.g., ABC Industries Ltd"
                    aria-invalid={!!formErrors.company_name}
                    aria-describedby={formErrors.company_name ? "name-error" : undefined}
                  />
                  {formErrors.company_name && (
                    <Box component="p" id="name-error" sx={{ fontSize: '0.875rem', color: 'error.main' }} role="alert">
                      {formErrors.company_name}
                    </Box>
                  )}
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="partner-sector">Industry Sector</Label>
                  <Input 
                    id="partner-sector" 
                    value={formData.industry_sector} 
                    onChange={e => handleInputChange("industry_sector", e.target.value)}
                    placeholder="e.g., Manufacturing"
                  />
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="partner-city">City</Label>
                  <Input 
                    id="partner-city" 
                    value={formData.city} 
                    onChange={e => handleInputChange("city", e.target.value)}
                    placeholder="e.g., Nairobi"
                  />
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="partner-contact">Contact Person</Label>
                  <Input 
                    id="partner-contact" 
                    value={formData.contact_person} 
                    onChange={e => handleInputChange("contact_person", e.target.value)}
                    placeholder="e.g., John Smith"
                  />
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="partner-email">Email</Label>
                  <Input 
                    id="partner-email" 
                    type="email" 
                    value={formData.contact_email} 
                    onChange={e => handleInputChange("contact_email", e.target.value)}
                    placeholder="e.g., john@company.com"
                    aria-invalid={!!formErrors.contact_email}
                    aria-describedby={formErrors.contact_email ? "email-error" : undefined}
                  />
                  {formErrors.contact_email && (
                    <Box component="p" id="email-error" sx={{ fontSize: '0.875rem', color: 'error.main' }} role="alert">
                      {formErrors.contact_email}
                    </Box>
                  )}
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="partner-phone">Phone</Label>
                  <Input 
                    id="partner-phone" 
                    value={formData.contact_phone} 
                    onChange={e => handleInputChange("contact_phone", e.target.value)}
                    placeholder="e.g., +254 700 000 000"
                  />
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="partner-slots">Max Attachment Slots</Label>
                  <Input 
                    id="partner-slots" 
                    type="number" 
                    min={MIN_SLOTS}
                    max={MAX_SLOTS}
                    value={formData.max_attachment_slots} 
                    onChange={e => handleInputChange("max_attachment_slots", parseInt(e.target.value) || DEFAULT_MAX_SLOTS)}
                    aria-invalid={!!formErrors.max_attachment_slots}
                    aria-describedby={formErrors.max_attachment_slots ? "slots-error" : undefined}
                  />
                  {formErrors.max_attachment_slots && (
                    <Box component="p" id="slots-error" sx={{ fontSize: '0.875rem', color: 'error.main' }} role="alert">
                      {formErrors.max_attachment_slots}
                    </Box>
                  )}
                </Box>
              </Box>
              <Button 
                type="submit" 
                sx={{ width: '100%' }}
                disabled={isMutating}
              >
                {isMutating ? "Saving..." : (editingPartner ? "Update Partner" : "Add Partner")}
              </Button>
            </Box>
          </DialogContent>
        </Dialog>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Company</TableHead>
              <TableHead>Sector</TableHead>
              <TableHead>Contact</TableHead>
              <TableHead>Slots</TableHead>
              <TableHead>Status</TableHead>
              <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {partners.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} sx={{ textAlign: 'center', color: 'text.secondary', py: 4 }}>
                  No partners found. Add one to get started.
                </TableCell>
              </TableRow>
            ) : (
              partners.map((partner: Partner) => (
                <TableRow key={partner.id}>
                  <TableCell sx={{ fontWeight: 500 }}>{partner.company_name}</TableCell>
                  <TableCell>{partner.industry_sector || "-"}</TableCell>
                  <TableCell>{partner.contact_person || "-"}</TableCell>
                  <TableCell>{partner.max_attachment_slots || "-"}</TableCell>
                  <TableCell>
                    <Badge variant={partner.is_active ? "default" : "secondary"}>
                      {partner.is_active ? "Active" : "Inactive"}
                    </Badge>
                  </TableCell>
                  <TableCell sx={{ textAlign: 'right' }}>
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      onClick={() => openEdit(partner)}
                      aria-label={`Edit ${partner.company_name}`}
                    >
                      <EditIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                    </Button>
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      onClick={() => handleDeleteClick(partner.id)}
                      aria-label={`Delete ${partner.company_name}`}
                    >
                      <DeleteIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </CardContent>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Removal</DialogTitle>
            <DialogDescription>
              Are you sure you want to remove <strong>{pendingDeletePartner?.company_name || "this partner"}</strong>?
              This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => setDeleteDialogOpen(false)}
              aria-label="Cancel removal"
            >
              Cancel
            </Button>
            <Button 
              variant="destructive" 
              onClick={confirmDelete}
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending ? "Removing..." : "Remove Partner"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
