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
import { useState } from "react";
import { useTranslation } from "react-i18next";

export default function BillingContactPage() {
  const { t } = useTranslation('pages');
  const { contact, isLoading, upsertContact, error } = useOrganizationBillingContact();
  const [formData, setFormData] = useState({
    billing_email: contact?.billing_email || "",
    billing_phone: contact?.billing_phone || "",
    billing_contact_name: contact?.billing_contact_name || "",
    finance_email: contact?.finance_email || "",
  });

  if (isLoading) {
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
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
    upsertContact.mutate({
      ...formData,
      id: contact?.id,
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Billing Contact" description="Manage billing contact info" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Contact</CardTitle>
            <PersonIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-lg font-bold truncate">{contact?.billing_contact_name || "-"}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Email</CardTitle>
            <EmailIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-lg font-bold truncate">{contact?.billing_email || "-"}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Phone</CardTitle>
            <PhoneIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-lg font-bold">{contact?.billing_phone || "-"}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Status</CardTitle>
            <BusinessIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className="text-lg font-bold text-green-600">{contact ? "Configured" : "Not Set"}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Contact Details</CardTitle><CardDescription>Update billing contact information</CardDescription></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-2">
            <Label>Contact Name</Label>
            <Input value={formData.billing_contact_name} onChange={(e) => setFormData({ ...formData, billing_contact_name: e.target.value })} placeholder="John Doe" />
          </div>
          <div className="grid gap-2">
            <Label>Billing Email</Label>
            <Input type="email" value={formData.billing_email} onChange={(e) => setFormData({ ...formData, billing_email: e.target.value })} placeholder="billing@school.com" />
          </div>
          <div className="grid gap-2">
            <Label>Finance Email</Label>
            <Input type="email" value={formData.finance_email} onChange={(e) => setFormData({ ...formData, finance_email: e.target.value })} placeholder="finance@school.com" />
          </div>
          <div className="grid gap-2">
            <Label>Phone</Label>
            <Input value={formData.billing_phone} onChange={(e) => setFormData({ ...formData, billing_phone: e.target.value })} placeholder="+254..." />
          </div>
          <Button onClick={handleSave} disabled={upsertContact.isPending}>Save</Button>
        </CardContent>
      </Card>
    </div>
  );
}
