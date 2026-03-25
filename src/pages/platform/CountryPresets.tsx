/**
 * CountryPresets - Country Configuration Management
 * Platform admin interface to view country presets with currency/grading/locale settings
 */
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import AddIcon from "@mui/icons-material/Add";
import EditIcon from "@mui/icons-material/Edit";
import PublicIcon from "@mui/icons-material/Public";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useCountryPresets } from "@/hooks/useCountryPresets";
import { PageHeader } from "@/components/shared/PageHeader";
import CircularProgress from "@mui/material/CircularProgress";
import { ErrorState } from "@/components/shared/ErrorState";
import Box from "@mui/material/Box";

const CountryPresets = () => {
  const { data: presets, isLoading, error } = useCountryPresets();

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} />
      </Box>
    );
  }

  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load country presets"
        message="Please try again or contact support."
      />
    );
  }

  const countryPresets = presets || [];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader 
        title="Country Presets & System Settings" 
        description="Manage currencies, grading scales, locale packs, and compliance toggles" 
      />

      <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
        <Button>
          <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
          Add Preset
        </Button>
      </Box>

      {countryPresets.length === 0 ? (
        <Card>
          <CardContent sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
            <PublicIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} />
            <p>No country presets configured</p>
          </CardContent>
        </Card>
      ) : (
        <Box sx={{ gridTemplateColumns: { lg: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
          {countryPresets.map((preset) => (
            <Card key={preset.id}>
              <CardHeader>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div>
                    <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <PublicIcon sx={{ height: 20, width: 20 }} />
                      {preset.country_name}
                    </CardTitle>
                    <CardDescription>
                      {preset.currency} • {preset.grading_system || 'Standard'} Grading
                    </CardDescription>
                  </div>
                  <Button size="sm" variant="outline">
                    <EditIcon sx={{ mr: 1, height: 16, width: 16 }} />
                    Edit
                  </Button>
                </Box>
              </CardHeader>
              <CardContent>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, fontSize: '0.875rem' }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Box component="span" sx={{ color: 'text.secondary' }}>Currency</Box>
                    <Badge variant="outline">{preset.currency}</Badge>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Box component="span" sx={{ color: 'text.secondary' }}>Language</Box>
                    <Badge variant="outline">{preset.language?.toUpperCase()}</Badge>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Box component="span" sx={{ color: 'text.secondary' }}>Timezone</Box>
                    <Box component="span" sx={{ fontWeight: 500, fontSize: '0.75rem' }}>{preset.timezone}</Box>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Box component="span" sx={{ color: 'text.secondary' }}>Date Format</Box>
                    <Box component="span" sx={{ fontWeight: 500 }}>{preset.date_format}</Box>
                  </Box>
                </Box>
              </CardContent>
            </Card>
          ))}
        </Box>
      )}
    </Box>
  );
};

export default CountryPresets;
