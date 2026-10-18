import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import ApartmentIcon from "@mui/icons-material/Apartment";
import SaveIcon from "@mui/icons-material/Save";
import SecurityIcon from "@mui/icons-material/Security";

import { Button } from "@/components/ui/button";
import Box from "@mui/material/Box";
import TextField from "@mui/material/TextField";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { ErrorState } from "@/components/shared/ErrorState";
import {
  fetchOwnerOrganization,
  updateOwnerOrganization,
} from "@/lib/api/owner";
import type { UpdateOrganizationInput } from "@/lib/api/owner/types-and-context";

type FormState = {
  name: string;
  code: string;
  email: string;
  phone: string;
  website: string;
  address: string;
  city: string;
  postal_code: string;
  principal_name: string;
  established_year: string;
};

const EMPTY_FORM: FormState = {
  name: "",
  code: "",
  email: "",
  phone: "",
  website: "",
  address: "",
  city: "",
  postal_code: "",
  principal_name: "",
  established_year: "",
};

const OrganizationSettings = () => {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<FormState>(EMPTY_FORM);

  const { data: organization, isLoading, error, refetch } = useQuery({
    queryKey: ["owner-organization-profile"],
    queryFn: fetchOwnerOrganization,
  });

  // Hydrate the form once the organization profile loads.
  useEffect(() => {
    if (!organization) return;
    setForm({
      name: organization.name ?? "",
      code: organization.code ?? "",
      email: organization.email ?? "",
      phone: organization.phone ?? "",
      website: organization.website ?? "",
      address: organization.address ?? "",
      city: organization.city ?? "",
      postal_code: organization.postal_code ?? "",
      principal_name: organization.principal_name ?? "",
      established_year: organization.established_year != null
        ? String(organization.established_year)
        : "",
    });
  }, [organization]);

  const setField = (key: keyof FormState) =>
    (e: React.ChangeEvent<HTMLInputElement>) =>
      setForm((prev) => ({ ...prev, [key]: e.target.value }));

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!organization) throw new Error("Organization not loaded");
      const trimmedYear = form.established_year.trim();
      const year = trimmedYear ? Number(trimmedYear) : undefined;
      if (year !== undefined && !Number.isFinite(year)) {
        throw new Error("Established year must be a number");
      }
      const payload: UpdateOrganizationInput = {
        name: form.name.trim(),
        code: form.code.trim() || undefined,
        email: form.email.trim() || undefined,
        phone: form.phone.trim() || undefined,
        website: form.website.trim() || undefined,
        address: form.address.trim() || undefined,
        city: form.city.trim() || undefined,
        postal_code: form.postal_code.trim() || undefined,
        principal_name: form.principal_name.trim() || undefined,
        established_year: year,
      };
      return updateOwnerOrganization(organization.id, payload);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["owner-organization-profile"] });
      toast.success("Organization settings saved");
    },
    onError: (error: Error) => {
      toast.error(`Failed to save settings: ${error.message}`);
    },
  });

  const canSave =
    !!organization && !saveMutation.isPending && form.name.trim().length > 0;

  // INV-TRUTH-001: an organization outage is not a blank settings record; do
  // not expose the empty form as though those values were loaded facts.
  if (error) return <ErrorState error={error} retry={() => { void refetch(); /* void: TanStack refetch does not reject by default */ }} />;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Organization Settings</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Manage branding, contact details, and regulatory info
          </Box>
        </div>
        <Button onClick={() => saveMutation.mutate()} disabled={!canSave}>
          <SaveIcon sx={{ mr: 1, height: 16, width: 16 }} />
          {saveMutation.isPending ? "Saving…" : "Save Changes"}
        </Button>
      </Box>

      {isLoading ? (
        <LoadingSpinner />
      ) : (
        <Box sx={{ display: 'grid', gap: 2 }}>
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <ApartmentIcon sx={{ height: 20, width: 20 }} />
                Organization Profile
              </CardTitle>
              <CardDescription>Branding and contact information</CardDescription>
            </CardHeader>
            <CardContent>
              <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
                <TextField
                  label="Organization name"
                  value={form.name}
                  onChange={setField("name")}
                  required
                  fullWidth
                  size="small"
                />
                <TextField
                  label="Primary contact name"
                  value={form.principal_name}
                  onChange={setField("principal_name")}
                  fullWidth
                  size="small"
                />
                <TextField
                  label="Contact email"
                  type="email"
                  value={form.email}
                  onChange={setField("email")}
                  fullWidth
                  size="small"
                />
                <TextField
                  label="Phone"
                  value={form.phone}
                  onChange={setField("phone")}
                  fullWidth
                  size="small"
                />
                <TextField
                  label="Website"
                  value={form.website}
                  onChange={setField("website")}
                  fullWidth
                  size="small"
                />
                <TextField
                  label="Address"
                  value={form.address}
                  onChange={setField("address")}
                  fullWidth
                  size="small"
                />
                <TextField
                  label="City"
                  value={form.city}
                  onChange={setField("city")}
                  fullWidth
                  size="small"
                />
                <TextField
                  label="Postal code"
                  value={form.postal_code}
                  onChange={setField("postal_code")}
                  fullWidth
                  size="small"
                />
              </Box>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <SecurityIcon sx={{ height: 20, width: 20 }} />
                Regulatory Information
              </CardTitle>
              <CardDescription>Compliance and legal details</CardDescription>
            </CardHeader>
            <CardContent>
              <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
                <TextField
                  label="Registration / code"
                  value={form.code}
                  onChange={setField("code")}
                  fullWidth
                  size="small"
                />
                <TextField
                  label="Year established"
                  type="number"
                  value={form.established_year}
                  onChange={setField("established_year")}
                  fullWidth
                  size="small"
                />
              </Box>
            </CardContent>
          </Card>
        </Box>
      )}
    </Box>
  );
};

export default OrganizationSettings;
