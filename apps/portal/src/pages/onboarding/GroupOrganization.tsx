import { useState } from "react";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import BusinessIcon from "@mui/icons-material/Business";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/lib/auth/supabase-client";
import { useToast } from "@/hooks/useToast";
import Box from "@mui/material/Box";

const CURRENCIES = [
  { code: "KES", name: "Kenyan Shilling" },
  { code: "UGX", name: "Ugandan Shilling" },
  { code: "TZS", name: "Tanzanian Shilling" },
  { code: "RWF", name: "Rwandan Franc" },
];

export default function GroupOrganization() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);

  const [formData, setFormData] = useState({
    name: "",
    billing_email: "",
    billing_phone: "",
    currency: "KES",
    region: "",
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.name || !formData.billing_email || !formData.currency) {
      toast({
        title: "Missing Information",
        description: "Please fill in all required fields",
        variant: "destructive",
      });
      return;
    }

    // Validate email
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.billing_email)) {
      toast({
        title: "Invalid Email",
        description: "Please enter a valid email address",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);

    try {
      const { data: session, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      if (!session.session) {
        throw new Error("No active session");
      }

      const { data, error } = await supabase.functions.invoke("onboarding-group", {
        body: {
          action: "create-org",
          ...formData,
        },
      });

      if (error) throw error;

      toast({
        title: "Organization Created",
        description: "Now you can add schools to your organization",
      });

      // Navigate to schools setup with organization ID
      navigate(`/onboarding/group/schools?org_id=${data.organization_id}`);
    } catch (error: unknown) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Error creating organization:", error);
      toast({
        title: "Setup Failed",
        description: error.message || "Please try again",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default', p: { xs: 2, md: 4 } }}>
      <Box sx={{ maxWidth: '48rem', mx: 'auto' }}>
        <Button variant="ghost" onClick={() => navigate("/onboarding/welcome")} sx={{ mb: 3 }}>
          <ArrowBackIcon sx={{ height: 16, width: 16, mr: 1 }} />
          Back
        </Button>

        <Card>
          <CardHeader>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1 }}>
              <Box sx={{ p: 1, borderRadius: '8px', bgcolor: 'primary.light', opacity: 0.1 }}>
                <BusinessIcon sx={{ height: 24, width: 24, color: 'primary.main' }} />
              </Box>
              <CardTitle sx={{ fontSize: '1.5rem' }}>Create your organization</CardTitle>
            </Box>
            <CardDescription>Enter your organization's details</CardDescription>
          </CardHeader>
          <CardContent>
            <Box component="form" onSubmit={handleSubmit} sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="name">Organization name *</Label>
                <Input
                  id="name"
                  placeholder="E.g., ABC Education Group"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                />
              </Box>

              <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 2 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="billing_email">Billing email *</Label>
                  <Input
                    id="billing_email"
                    type="email"
                    placeholder="billing@organization.com"
                    value={formData.billing_email}
                    onChange={(e) => setFormData({ ...formData, billing_email: e.target.value })}
                    required
                  />
                </Box>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="billing_phone">Billing Phone</Label>
                  <Input
                    id="billing_phone"
                    type="tel"
                    placeholder="+254 XXX XXX XXX"
                    value={formData.billing_phone}
                    onChange={(e) => setFormData({ ...formData, billing_phone: e.target.value })}
                  />
                </Box>
              </Box>

              <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 2 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="currency">Currency *</Label>
                  <Select
                    value={formData.currency}
                    onValueChange={(value) => setFormData({ ...formData, currency: value })}
                  >
                    <SelectTrigger id="currency">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {CURRENCIES.map((currency) => (
                        <SelectItem key={currency.code} value={currency.code}>
                          {currency.name} ({currency.code})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Box>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="region">Region</Label>
                  <Input
                    id="region"
                    placeholder="E.g., East Africa"
                    value={formData.region}
                    onChange={(e) => setFormData({ ...formData, region: e.target.value })}
                  />
                </Box>
              </Box>

              <Box sx={{ display: 'flex', gap: 1.5, pt: 2 }}>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => navigate("/onboarding/welcome")}
                  sx={{ flex: 1 }}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={isLoading} sx={{ flex: 1 }}>
                  {isLoading ? "Creating..." : "Continue to Add Schools"}
                </Button>
              </Box>
            </Box>
          </CardContent>
        </Card>
      </Box>
    </Box>
  );
}
