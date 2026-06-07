import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import BusinessIcon from "@mui/icons-material/Business";
import CircularProgress from "@mui/material/CircularProgress";
import DeleteIcon from "@mui/icons-material/Delete";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/useToast";
import { supabase } from "@/integrations/supabase/client";
import Box from "@mui/material/Box";

const COUNTRIES = [
  { code: "KE", name: "Kenya" },
  { code: "UG", name: "Uganda" },
  { code: "TZ", name: "Tanzania" },
  { code: "RW", name: "Rwanda" },
  { code: "NG", name: "Nigeria" },
];

const INSTITUTION_LEVELS = [
  { value: "primary", label: "Primary School" },
  { value: "secondary", label: "Secondary School" },
  { value: "tvet", label: "TVET/Vocational" },
  { value: "university", label: "University/College" },
];

interface School {
  name: string;
  country_code: string;
  region: string;
  level: string;
  principal_email: string;
}

export default function GroupSchools() {
  const [searchParams] = useSearchParams();
  const orgId = searchParams.get("org_id");
  const navigate = useNavigate();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [schools, setSchools] = useState<School[]>([
    {
      name: "",
      country_code: "KE",
      region: "",
      level: "secondary",
      principal_email: "",
    },
  ]);

  const addSchool = () => {
    setSchools([
      ...schools,
      {
        name: "",
        country_code: "KE",
        region: "",
        level: "secondary",
        principal_email: "",
      },
    ]);
  };

  const removeSchool = (index: number) => {
    if (schools.length > 1) {
      setSchools(schools.filter((_, i) => i !== index));
    }
  };

  const updateSchool = (index: number, field: keyof School, value: string) => {
    const newSchools = [...schools];
    newSchools[index][field] = value;
    setSchools(newSchools);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!orgId) {
      toast({
        title: "Error",
        description: "Organization ID missing",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);

    try {
      const { error } = await supabase.functions.invoke("onboarding-group", {
        body: {
          action: "add-schools",
          organization_id: orgId,
          schools: schools.map((school) => ({
            ...school,
            institution_level: school.level,
          })),
        },
      });

      if (error) throw error;

      toast({
        title: "Schools Added",
        description: "Invitations sent to school principals",
      });

      navigate("/dashboard");
    } catch (error: unknown) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Error adding schools:", error);
      toast({
        title: "Failed to Add Schools",
        description: error.message || "Please try again",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  if (!orgId) {
    return (
      <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', p: 2, background: 'linear-gradient(to bottom right, hsl(var(--primary) / 0.05), var(--background), hsl(var(--primary) / 0.1))' }}>
        <Card sx={{ width: '100%', maxWidth: '2xl' }}>
          <CardHeader>
            <CardTitle>Invalid Link</CardTitle>
            <CardDescription>Organization ID is missing. Please start over.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={() => navigate("/auth")}>Return to sign in</Button>
          </CardContent>
        </Card>
      </Box>
    );
  }

  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', p: 2, background: 'linear-gradient(to bottom right, hsl(var(--primary) / 0.05), var(--background), hsl(var(--primary) / 0.1))' }}>
      <Card sx={{ width: '100%', maxWidth: '4xl' }}>
        <CardHeader>
          <Box sx={{ mx: 'auto', width: '48px', height: '48px', borderRadius: '9999px', display: 'flex', alignItems: 'center', justifyContent: 'center', mb: 1, bgcolor: 'primary.light', opacity: 0.1 }}>
            <BusinessIcon sx={{ height: 24, width: 24, color: 'primary.main' }} />
          </Box>
          <CardTitle sx={{ textAlign: 'center', fontSize: '1.5rem' }}>Add Schools to Your Organization</CardTitle>
          <CardDescription sx={{ textAlign: 'center' }}>
            Add schools and invite principals to manage each one
          </CardDescription>
        </CardHeader>

        <CardContent>
          <Box component="form" onSubmit={handleSubmit} sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            {schools.map((school, index) => (
              <Card key={index} sx={{ position: 'relative' }}>
                <CardHeader sx={{ pb: 2 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <CardTitle sx={{ fontSize: '1rem' }}>School {index + 1}</CardTitle>
                    {schools.length > 1 && (
                      <Button
                        aria-label={`Delete School ${index + 1}`}
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => removeSchool(index)}
                      >
                        <DeleteIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
                      </Button>
                    )}
                  </Box>
                </CardHeader>
                <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Label htmlFor={`school-name-${index}`}>School name *</Label>
                    <Input
                      id={`school-name-${index}`}
                      value={school.name}
                      onChange={(e) => updateSchool(index, "name", e.target.value)}
                      placeholder="e.g., St. Mary's Secondary School"
                      required
                    />
                  </Box>

                  <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                      <Label htmlFor={`school-country-${index}`}>Country *</Label>
                      <Select
                        value={school.country_code}
                        onValueChange={(value) => updateSchool(index, "country_code", value)}
                      >
                        <SelectTrigger id={`school-country-${index}`}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {COUNTRIES.map((c) => (
                            <SelectItem key={c.code} value={c.code}>
                              {c.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </Box>

                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                      <Label htmlFor={`school-region-${index}`}>Region/City *</Label>
                      <Input
                        id={`school-region-${index}`}
                        value={school.region}
                        onChange={(e) => updateSchool(index, "region", e.target.value)}
                        placeholder="e.g., Nairobi"
                        required
                      />
                    </Box>
                  </Box>

                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Label htmlFor={`school-level-${index}`}>Institution Level *</Label>
                    <Select
                      value={school.level}
                      onValueChange={(value) => updateSchool(index, "level", value)}
                    >
                      <SelectTrigger id={`school-level-${index}`}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {INSTITUTION_LEVELS.map((level) => (
                          <SelectItem key={level.value} value={level.value}>
                            {level.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Box>

                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Label htmlFor={`principal-email-${index}`}>Principal Email *</Label>
                    <Input
                      id={`principal-email-${index}`}
                      type="email"
                      value={school.principal_email}
                      onChange={(e) => updateSchool(index, "principal_email", e.target.value)}
                      placeholder="principal@school.edu"
                      required
                    />
                    <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                      We'll send an invitation to this principal to set up their school
                    </Box>
                  </Box>
                </CardContent>
              </Card>
            ))}

            <Button
              type="button"
              variant="outline"
              sx={{ width: '100%' }}
              onClick={addSchool}
            >
              <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Add Another School
            </Button>

            <Box sx={{ display: 'flex', gap: 1.5, pt: 2 }}>
              <Button
                type="button"
                variant="outline"
                sx={{ flex: 1 }}
                onClick={() => navigate("/dashboard")}
              >
                Skip for Now
              </Button>
              <Button type="submit" sx={{ flex: 1 }} disabled={isLoading}>
                {isLoading && <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />}
                Send Invitations & Complete
              </Button>
            </Box>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
