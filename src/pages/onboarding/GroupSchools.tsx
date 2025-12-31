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
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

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
      const { data, error } = await supabase.functions.invoke("onboarding-group", {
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
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary/5 via-background to-primary/10 p-4">
        <Card className="w-full max-w-2xl">
          <CardHeader>
            <CardTitle>Invalid Link</CardTitle>
            <CardDescription>Organization ID is missing. Please start over.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={() => navigate("/auth")}>Return to sign in</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary/5 via-background to-primary/10 p-4">
      <Card className="w-full max-w-4xl">
        <CardHeader>
          <div className="mx-auto w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center mb-2">
            <BusinessIcon className="h-6 w-6 text-primary" />
          </div>
          <CardTitle className="text-center text-2xl">Add Schools to Your Organization</CardTitle>
          <CardDescription className="text-center">
            Add schools and invite principals to manage each one
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            {schools.map((school, index) => (
              <Card key={index} className="relative">
                <CardHeader className="pb-4">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base">School {index + 1}</CardTitle>
                    {schools.length > 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => removeSchool(index)}
                      >
                        <DeleteIcon className="h-4 w-4 text-destructive" />
                      </Button>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor={`school-name-${index}`}>School name *</Label>
                    <Input
                      id={`school-name-${index}`}
                      value={school.name}
                      onChange={(e) => updateSchool(index, "name", e.target.value)}
                      placeholder="e.g., St. Mary's Secondary School"
                      required
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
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
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor={`school-region-${index}`}>Region/City *</Label>
                      <Input
                        id={`school-region-${index}`}
                        value={school.region}
                        onChange={(e) => updateSchool(index, "region", e.target.value)}
                        placeholder="e.g., Nairobi"
                        required
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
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
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor={`principal-email-${index}`}>Principal Email *</Label>
                    <Input
                      id={`principal-email-${index}`}
                      type="email"
                      value={school.principal_email}
                      onChange={(e) => updateSchool(index, "principal_email", e.target.value)}
                      placeholder="principal@school.edu"
                      required
                    />
                    <p className="text-xs text-muted-foreground">
                      We'll send an invitation to this principal to set up their school
                    </p>
                  </div>
                </CardContent>
              </Card>
            ))}

            <Button
              type="button"
              variant="outline"
              className="w-full"
              onClick={addSchool}
            >
              <AddIcon className="mr-2 h-4 w-4" />
              Add Another School
            </Button>

            <div className="flex gap-3 pt-4">
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                onClick={() => navigate("/dashboard")}
              >
                Skip for Now
              </Button>
              <Button type="submit" className="flex-1" disabled={isLoading}>
                {isLoading && <CircularProgress className="mr-2 h-4 w-4 animate-spin" />}
                Send Invitations & Complete
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
