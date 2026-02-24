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

const CountryPresets = () => {
  const { data: presets, isLoading, error } = useCountryPresets();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <CircularProgress className="h-8 w-8 animate-spin text-primary" />
      </div>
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
    <div className="space-y-6">
      <PageHeader 
        title="Country Presets & System Settings" 
        description="Manage currencies, grading scales, locale packs, and compliance toggles" 
      />

      <div className="flex justify-end">
        <Button>
          <AddIcon className="mr-2 h-4 w-4" />
          Add Preset
        </Button>
      </div>

      {countryPresets.length === 0 ? (
        <Card>
          <CardContent className="text-center py-12 text-muted-foreground">
            <PublicIcon className="h-12 w-12 mx-auto mb-4 opacity-20" />
            <p>No country presets configured</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {countryPresets.map((preset) => (
            <Card key={preset.id}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <PublicIcon className="h-5 w-5" />
                      {preset.country_name}
                    </CardTitle>
                    <CardDescription>
                      {preset.currency} • {preset.grading_system || 'Standard'} Grading
                    </CardDescription>
                  </div>
                  <Button size="sm" variant="outline">
                    <EditIcon className="mr-2 h-4 w-4" />
                    Edit
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Currency</span>
                    <Badge variant="outline">{preset.currency}</Badge>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Language</span>
                    <Badge variant="outline">{preset.language?.toUpperCase()}</Badge>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Timezone</span>
                    <span className="font-medium text-xs">{preset.timezone}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Date Format</span>
                    <span className="font-medium">{preset.date_format}</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export default CountryPresets;
