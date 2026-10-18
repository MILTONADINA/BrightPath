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
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import BusinessIcon from "@mui/icons-material/Business";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import { Box } from "@mui/material";
import { prodConsole } from "@/lib/production-logger";
import { PartnerFormDialog } from "./PartnerFormDialog";
import { PartnerTable } from "./PartnerTable";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import EditIcon from "@mui/icons-material/Edit";

// Constants
const QUERY_STALE_TIME = 5 * 60 * 1000;
const DEFAULT_MAX_SLOTS = 5;
const MIN_SLOTS = 1;
const MAX_SLOTS = 100;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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

export function PartnerList() {
  const { profile, hasRole } = useAuth();
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [editingPartner, setEditingPartner] = useState<Partner | null>(null);
  const [formData, setFormData] = useState<PartnerFormData>({
    company_name: "", industry_sector: "", contact_person: "",
    contact_email: "", contact_phone: "", city: "", max_attachment_slots: DEFAULT_MAX_SLOTS
  });
  const [formErrors, setFormErrors] = useState<FormErrors>({});

  const tenantId = profile?.tenant_id;
  const canDeletePartners = hasRole("admin");

  const { data: partners = [], isLoading, isError, error } = useQuery({
    queryKey: ["tvet-partners", tenantId],
    queryFn: async () => { if (!tenantId) return []; return fetchPartners(); },
    enabled: !!tenantId, staleTime: QUERY_STALE_TIME, retry: 2
  });

  const pendingDeletePartner = useMemo(() =>
    partners?.find((p: Partner) => p.id === pendingDeleteId),
    [partners, pendingDeleteId]
  );

  const validateForm = useCallback((data: PartnerFormData): FormErrors => {
    const errors: FormErrors = {};
    const trimmedName = data.company_name.trim();
    if (!trimmedName) errors.company_name = "Company name is required";
    else if (trimmedName.length < 2) errors.company_name = "Company name must be at least 2 characters";
    if (data.contact_email.trim() && !EMAIL_PATTERN.test(data.contact_email.trim())) errors.contact_email = "Please enter a valid email address";
    if (data.max_attachment_slots < MIN_SLOTS || data.max_attachment_slots > MAX_SLOTS) errors.max_attachment_slots = `Slots must be between ${MIN_SLOTS} and ${MAX_SLOTS}`;
    return errors;
  }, []);

  const createMutation = useMutation({
    mutationFn: async (data: PartnerFormData) => {
      if (!tenantId) throw new Error("No tenant context");
      const payload: CreatePartnerPayload = {
        company_name: data.company_name.trim(), industry_sector: data.industry_sector.trim() || undefined,
        contact_person: data.contact_person.trim() || undefined, contact_email: data.contact_email.trim() || undefined,
        contact_phone: data.contact_phone.trim() || undefined, city: data.city.trim() || undefined,
        max_attachment_slots: data.max_attachment_slots
      };
      return createPartner(payload);
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ["tvet-partners", tenantId] }); toast.success("Partner added successfully"); closeDialog(); },
    onError: (error: Error) => { prodConsole.error("Error creating partner:", error); toast.error(error.message.includes("duplicate") ? "A partner with this name already exists" : "Failed to add partner. Please try again."); }
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, ...data }: PartnerFormData & { id: string }) => {
      if (!tenantId) throw new Error("No tenant context");
      const payload: UpdatePartnerPayload = {
        company_name: data.company_name.trim(), industry_sector: data.industry_sector.trim() || undefined,
        contact_person: data.contact_person.trim() || undefined, contact_email: data.contact_email.trim() || undefined,
        contact_phone: data.contact_phone.trim() || undefined, city: data.city.trim() || undefined,
        max_attachment_slots: data.max_attachment_slots
      };
      return updatePartner(id, payload);
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ["tvet-partners", tenantId] }); toast.success("Partner updated successfully"); closeDialog(); },
    onError: (error: Error) => { prodConsole.error("Error updating partner:", error); toast.error(error.message.includes("duplicate") ? "A partner with this name already exists" : "Failed to update partner. Please try again."); }
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => { if (!tenantId) throw new Error("No tenant context"); return deletePartner(id); },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ["tvet-partners", tenantId] }); toast.success("Partner removed successfully"); setDeleteDialogOpen(false); setPendingDeleteId(null); },
    onError: (error: Error) => { prodConsole.error("Error deleting partner:", error); toast.error(error.message.includes("placements") ? "Cannot remove partner with active attachments. End attachments first." : "Failed to remove partner. Please try again."); }
  });

  const resetForm = useCallback(() => {
    setFormData({ company_name: "", industry_sector: "", contact_person: "", contact_email: "", contact_phone: "", city: "", max_attachment_slots: DEFAULT_MAX_SLOTS });
    setFormErrors({});
  }, []);

  const closeDialog = useCallback(() => { setIsDialogOpen(false); setEditingPartner(null); resetForm(); }, [resetForm]);

  const handleSubmit = useCallback((e: React.FormEvent) => {
    e.preventDefault();
    const errors = validateForm(formData);
    if (Object.keys(errors).length > 0) { setFormErrors(errors); return; }
    setFormErrors({});
    if (editingPartner) updateMutation.mutate({ id: editingPartner.id, ...formData });
    else createMutation.mutate(formData);
  }, [formData, editingPartner, validateForm, createMutation, updateMutation]);

  const openEdit = useCallback((partner: Partner) => {
    setEditingPartner(partner);
    setFormData({ company_name: partner.company_name, industry_sector: partner.industry_sector || "", contact_person: partner.contact_person || "", contact_email: partner.contact_email || "", contact_phone: partner.contact_phone || "", city: partner.city || "", max_attachment_slots: partner.max_attachment_slots || DEFAULT_MAX_SLOTS });
    setFormErrors({});
    setIsDialogOpen(true);
  }, []);

  const openCreate = useCallback(() => { setEditingPartner(null); resetForm(); }, [resetForm]);

  const handleInputChange = useCallback((field: keyof PartnerFormData, value: string | number) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (formErrors[field as keyof FormErrors]) setFormErrors(prev => ({ ...prev, [field]: undefined }));
  }, [formErrors]);

  if (isLoading) {
    return <Card><CardContent sx={{ py: 4 }}><Box sx={{ textAlign: 'center', color: 'text.secondary' }}>Loading partners...</Box></CardContent></Card>;
  }

  if (isError) {
    return <Card><CardContent sx={{ py: 4 }}><Alert variant="destructive"><ErrorOutlineIcon sx={{ height: 16, width: 16 }} /><AlertDescription>Failed to load partners: {error instanceof Error ? error.message : "Unknown error"}</AlertDescription></Alert></CardContent></Card>;
  }

  const isMutating = createMutation.isPending || updateMutation.isPending;

  return (
    <Card>
      <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <BusinessIcon sx={{ height: 20, width: 20 }} />
          Industry Partners
        </CardTitle>
        <PartnerFormDialog
          isOpen={isDialogOpen}
          onOpenChange={setIsDialogOpen}
          isEditing={!!editingPartner}
          formData={formData}
          formErrors={formErrors}
          isMutating={isMutating}
          onSubmit={handleSubmit}
          onInputChange={handleInputChange}
          onOpenCreate={openCreate}
          onClose={closeDialog}
        />
      </CardHeader>
      <CardContent>
        {canDeletePartners ? (
          <PartnerTable partners={partners} onEdit={openEdit} onDelete={(id) => { setPendingDeleteId(id); setDeleteDialogOpen(true); }} />
        ) : (
          <Table>
            <TableHeader><TableRow><TableHead>Company</TableHead><TableHead>Sector</TableHead><TableHead>Status</TableHead><TableHead sx={{ textAlign: 'right' }}>Actions</TableHead></TableRow></TableHeader>
            <TableBody>
              {partners.map((partner) => (
                <TableRow key={partner.id}>
                  <TableCell sx={{ fontWeight: 500 }}>{partner.company_name}</TableCell>
                  <TableCell>{partner.industry_sector || "-"}</TableCell>
                  <TableCell><Badge variant={partner.is_active ? "default" : "secondary"}>{partner.is_active ? "Active" : "Inactive"}</Badge></TableCell>
                  <TableCell sx={{ textAlign: 'right' }}>
                    <Button variant="ghost" size="sm" onClick={() => openEdit(partner)} aria-label={`Edit ${partner.company_name}`}>
                      <EditIcon sx={{ height: 16, width: 16 }} />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>

      {canDeletePartners && <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Removal</DialogTitle>
            <DialogDescription>
              Are you sure you want to remove <strong>{pendingDeletePartner?.company_name || "this partner"}</strong>? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteDialogOpen(false)} aria-label="Cancel removal">Cancel</Button>
            <Button variant="destructive" onClick={() => { if (pendingDeleteId) deleteMutation.mutate(pendingDeleteId); }} disabled={deleteMutation.isPending}>
              {deleteMutation.isPending ? "Removing..." : "Remove Partner"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>}
    </Card>
  );
}
