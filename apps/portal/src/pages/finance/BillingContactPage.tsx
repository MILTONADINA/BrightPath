/**
 * Billing Contact Page
 * Manage organization billing contact information
 */

import BusinessIcon from "@mui/icons-material/Business";
import { ErrorState } from "@/components/shared/ErrorState";
import EmailIcon from "@mui/icons-material/Email";
import PhoneIcon from "@mui/icons-material/Phone";
import PersonIcon from "@mui/icons-material/Person";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useOrganizationBillingContact } from "@/hooks/useOrganizationBillingContact";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import Box from "@mui/material/Box";

export default function BillingContactPage() {
  const { contact, isLoading, upsertContact, error } = useOrganizationBillingContact();
  const [formData, setFormData] = useState({
    billing_email: contact?.email || "",
    billing_phone: contact?.phone || "",
    billing_contact_name: contact?.name || "",
  });

  // The query is still loading on first render, so the useState seed above is
  // empty. Resync the form once the loaded contact arrives so an existing
  // billing contact is shown (and not silently overwritten by a blank Save).
  useEffect(() => {
    if (contact) {
      setFormData({
        billing_email: contact.email || "",
        billing_phone: contact.phone || "",
        billing_contact_name: contact.name || "",
      });
    }
  }, [contact]);

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
  }


  // Error state
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  const handleSave = () => {
    // Block a partial/blank Save from overwriting stored billing PII.
    if (!formData.billing_contact_name.trim() || !formData.billing_email.trim()) {
      toast.error("Contact name and billing email are required");
      return;
    }
    upsertContact.mutate({ ...formData });
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Billing Contact" description="Manage billing contact info" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Contact</CardTitle>
            <PersonIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.125rem', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{contact?.name || "-"}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Email</CardTitle>
            <EmailIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.125rem', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{contact?.email || "-"}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Phone</CardTitle>
            <PhoneIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.125rem', fontWeight: 700 }}>{contact?.phone || "-"}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Status</CardTitle>
            <BusinessIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.125rem', fontWeight: 700, color: 'success.main' }}>{contact ? "Configured" : "Not Set"}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Contact Details</CardTitle><CardDescription>Update billing contact information</CardDescription></CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'grid', gap: 1 }}>
            <Label htmlFor="billing_contact_name">Contact Name</Label>
            <Input id="billing_contact_name" value={formData.billing_contact_name} onChange={(e) => setFormData({ ...formData, billing_contact_name: e.target.value })} placeholder="John Doe" />
          </Box>
          <Box sx={{ display: 'grid', gap: 1 }}>
            <Label htmlFor="billing_email">Billing Email</Label>
            <Input id="billing_email" type="email" value={formData.billing_email} onChange={(e) => setFormData({ ...formData, billing_email: e.target.value })} placeholder="billing@school.com" />
          </Box>
          <Box sx={{ display: 'grid', gap: 1 }}>
            <Label htmlFor="billing_phone">Phone</Label>
            <Input id="billing_phone" value={formData.billing_phone} onChange={(e) => setFormData({ ...formData, billing_phone: e.target.value })} placeholder="+254..." />
          </Box>
          <Button onClick={handleSave} disabled={upsertContact.isPending}>{upsertContact.isPending ? "Saving..." : "Save"}</Button>
        </CardContent>
      </Card>
    </Box>
  );
}
