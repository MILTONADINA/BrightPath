import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import BusinessIcon from '@mui/icons-material/Business';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/useToast';
import { useAuth } from '@/contexts/AuthContext';
import { setupService } from '@/lib/api/setup';
import { fetchCountries } from '@/lib/api/settings';
import Box from '@mui/material/Box';

const fieldSx = { display: 'flex', flexDirection: 'column', gap: 1 } as const;
const twoColumnSx = {
  gridTemplateColumns: { md: 'repeat(2, 1fr)' },
  display: 'grid',
  gap: 2,
} as const;

export default function GroupOrganization() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user, profile } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const {
    data: countries = [],
    isLoading: countriesLoading,
    error: countriesError,
  } = useQuery({
    queryKey: ['country-presets', 'group-onboarding'],
    queryFn: fetchCountries,
  });

  const [formData, setFormData] = useState({
    name: '',
    billing_email: '',
    billing_phone: '',
    country_code: '',
    region: '',
  });
  const selectedCountry = countries.find((country) => country.id === formData.country_code);
  const selectedCurrency = selectedCountry
    ? typeof selectedCountry.currency === 'string'
      ? selectedCountry.currency
      : selectedCountry.currency.code
    : '';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.name || !formData.billing_email || !formData.country_code) {
      toast({
        title: 'Missing Information',
        description: 'Please fill in all required fields',
        variant: 'destructive',
      });
      return;
    }

    // Validate email
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.billing_email)) {
      toast({
        title: 'Invalid Email',
        description: 'Please enter a valid email address',
        variant: 'destructive',
      });
      return;
    }

    setIsLoading(true);

    try {
      if (!user) {
        throw new Error('No active session');
      }
      if (!selectedCountry || !selectedCurrency) {
        throw new Error('The selected country is no longer available');
      }
      const accountEmail = user.email ?? profile?.email;
      if (!accountEmail) {
        throw new Error('Your account has no email address on file');
      }
      const metadata = (user.user_metadata ?? {}) as Record<string, unknown>;
      const ownerName =
        profile?.full_name?.trim() ||
        (typeof metadata.full_name === 'string' && metadata.full_name.trim()) ||
        (typeof metadata.name === 'string' && metadata.name.trim()) ||
        accountEmail.split('@')[0];

      const result = await setupService.initializeGroupTenant({
        p_user_id: user.id,
        p_organization_name: formData.name.trim(),
        p_country_code: selectedCountry.id,
        p_currency: selectedCurrency,
        p_full_name: ownerName,
        p_email: formData.billing_email.trim(),
        p_timezone: selectedCountry.timezone,
        p_phone: formData.billing_phone.trim() || undefined,
        p_region: formData.region.trim() || undefined,
      });
      if (!result.organization_id) {
        throw new Error('Organization setup returned no root organization');
      }

      toast({
        title: 'Organization Created',
        description: 'Now you can add schools to your organization',
      });

      // Navigate to schools setup with organization ID
      void navigate(`/onboarding/group/schools?org_id=${result.organization_id}`); // void: navigate does not reject
    } catch (error: unknown) {
      const { prodConsole } = await import('@/lib/production-logger');
      prodConsole.error('Error creating organization:', error);
      toast({
        title: 'Setup Failed',
        description:
          error instanceof Error ? error.message : 'Please try again',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default', p: { xs: 2, md: 4 } }}>
      <Box sx={{ maxWidth: '48rem', mx: 'auto' }}>
        <Button
          variant="ghost"
          onClick={() => { void navigate('/onboarding/welcome'); }}
          sx={{ mb: 3 }}
        >
          <ArrowBackIcon sx={{ height: 16, width: 16, mr: 1 }} />
          Back
        </Button>

        <Card>
          <CardHeader>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1 }}>
              <Box
                sx={{
                  p: 1,
                  borderRadius: '8px',
                  bgcolor: 'primary.light',
                  opacity: 0.1,
                }}
              >
                <BusinessIcon sx={{ height: 24, width: 24, color: 'primary.main' }} />
              </Box>
              <CardTitle sx={{ fontSize: '1.5rem' }}>Create your organization</CardTitle>
            </Box>
            <CardDescription>Enter your organization's details</CardDescription>
          </CardHeader>
          <CardContent>
            <Box
              component="form"
              onSubmit={(e) => { void handleSubmit(e); }}
              sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}
            >
              <Box sx={fieldSx}>
                <Label htmlFor="name">Organization name *</Label>
                <Input
                  id="name"
                  placeholder="E.g., ABC Education Group"
                  value={formData.name}
                  onChange={(e) =>
                    setFormData({ ...formData, name: e.target.value })
                  }
                  required
                />
              </Box>

              <Box sx={twoColumnSx}>
                <Box sx={fieldSx}>
                  <Label htmlFor="billing_email">Billing email *</Label>
                  <Input
                    id="billing_email"
                    type="email"
                    placeholder="billing@organization.com"
                    value={formData.billing_email}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        billing_email: e.target.value,
                      })
                    }
                    required
                  />
                </Box>

                <Box sx={fieldSx}>
                  <Label htmlFor="billing_phone">Billing Phone</Label>
                  <Input
                    id="billing_phone"
                    type="tel"
                    placeholder="+254 XXX XXX XXX"
                    value={formData.billing_phone}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        billing_phone: e.target.value,
                      })
                    }
                  />
                </Box>
              </Box>

              <Box sx={twoColumnSx}>
                <Box sx={fieldSx}>
                  <Label htmlFor="country">Country *</Label>
                  <Select
                    value={formData.country_code}
                    onValueChange={(value) =>
                      setFormData({ ...formData, country_code: value })
                    }
                  >
                    <SelectTrigger id="country">
                      <SelectValue placeholder="Select a country" />
                    </SelectTrigger>
                    <SelectContent>
                      {countries.map((country) => (
                        <SelectItem key={country.id} value={country.id}>
                          {country.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Box>

                <Box sx={fieldSx}>
                  <Label htmlFor="currency">Currency</Label>
                  <Input
                    id="currency"
                    value={selectedCurrency}
                    placeholder="Set by the selected country"
                    readOnly
                  />
                </Box>
              </Box>

              <Box sx={fieldSx}>
                <Label htmlFor="region">Head office region/city</Label>
                <Input
                  id="region"
                  placeholder="E.g., Nairobi"
                  value={formData.region}
                  onChange={(e) =>
                    setFormData({ ...formData, region: e.target.value })
                  }
                />
              </Box>

              {countriesLoading && (
                <Box role="status" sx={{ color: 'text.secondary' }}>
                  Loading supported countries…
                </Box>
              )}
              {countriesError && (
                <Box role="alert" sx={{ color: 'error.main' }}>
                  Supported countries could not be loaded. Retry before
                  continuing.
                </Box>
              )}

              <Box sx={{ display: 'flex', gap: 1.5, pt: 2 }}>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => { void navigate('/onboarding/welcome'); }}
                  sx={{ flex: 1 }}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={
                    isLoading || countriesLoading || Boolean(countriesError)
                  }
                  sx={{ flex: 1 }}
                >
                  {isLoading ? 'Creating...' : 'Continue to Add Schools'}
                </Button>
              </Box>
            </Box>
          </CardContent>
        </Card>
      </Box>
    </Box>
  );
}
