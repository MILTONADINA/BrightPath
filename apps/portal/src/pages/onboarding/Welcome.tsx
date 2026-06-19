import { useEffect, useState } from "react";
import BusinessIcon from "@mui/icons-material/Business";
import SchoolIcon from "@mui/icons-material/School";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { onActivate } from "@/lib/a11y/activate";
import Box from "@mui/material/Box";

export default function OnboardingWelcome() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [choice, setChoice] = useState<"group" | "standalone" | null>(null);
  const [fullName, setFullName] = useState("");

  useEffect(() => {
    // Get choice from URL or user metadata
    const choiceParam = searchParams.get("choice") as "group" | "standalone";
    if (choiceParam) {
      setChoice(choiceParam);
    }

    // Get user info
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) {
        setFullName(data.user.user_metadata.full_name || "");
        if (!choiceParam) {
          setChoice(data.user.user_metadata.onboarding_choice);
        }
      }
    });
  }, [searchParams]);

  const handleChoice = (selectedChoice: "group" | "standalone") => {
    if (selectedChoice === "standalone") {
      navigate("/onboarding/standalone/school");
    } else {
      navigate("/onboarding/group/organization");
    }
  };

  if (!choice) {
    return (
      <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: 'background.default', p: 2 }}>
        <Box sx={{ textAlign: 'center' }}>
          <Box sx={{ animation: 'spin 1s linear infinite', borderRadius: '9999px', height: '32px', width: '32px', borderColor: 'primary.main', borderBottom: 2, mx: 'auto' }}></Box>
          <Box component="p" sx={{ mt: 2, color: 'text.secondary' }}>Loading...</Box>
        </Box>
      </Box>
    );
  }

  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: 'background.default', p: 2 }}>
      <Box sx={{ width: '100%', maxWidth: '56rem' }}>
        <Box sx={{ textAlign: 'center', mb: 4 }}>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700, mb: 1 }}>Welcome to BrightPath{fullName ? `, ${fullName}` : ""}!</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>Let's get you set up</Box>
        </Box>

        {choice === "standalone" ? (
          <Box sx={{ maxWidth: '42rem', mx: 'auto' }}>
            <Card sx={{ transition: 'color 150ms, background-color 150ms', cursor: 'pointer', border: 2, borderColor: 'primary.light', '&:hover': { borderColor: 'primary.main' } }} role="button" tabIndex={0} onClick={() => handleChoice("standalone")} onKeyDown={onActivate(() => handleChoice("standalone"))}>
              <CardHeader>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                  <Box sx={{ p: 1.5, borderRadius: '8px', bgcolor: 'primary.light', opacity: 0.1 }}>
                    <SchoolIcon sx={{ height: 32, width: 32, color: 'primary.main' }} />
                  </Box>
                  <div>
                    <CardTitle>Set up your school</CardTitle>
                    <CardDescription>Configure your school's basic information</CardDescription>
                  </div>
                </Box>
              </CardHeader>
              <CardContent>
                <Button sx={{ width: '100%' }} size="lg">
                  Continue Setup
                </Button>
              </CardContent>
            </Card>
          </Box>
        ) : (
          <Box sx={{ maxWidth: '42rem', mx: 'auto' }}>
            <Card sx={{ transition: 'color 150ms, background-color 150ms', cursor: 'pointer', border: 2, borderColor: 'primary.light', '&:hover': { borderColor: 'primary.main' } }} role="button" tabIndex={0} onClick={() => handleChoice("group")} onKeyDown={onActivate(() => handleChoice("group"))}>
              <CardHeader>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                  <Box sx={{ p: 1.5, borderRadius: '8px', bgcolor: 'primary.light', opacity: 0.1 }}>
                    <BusinessIcon sx={{ height: 32, width: 32, color: 'primary.main' }} />
                  </Box>
                  <div>
                    <CardTitle>Create your organization</CardTitle>
                    <CardDescription>Set up your group and add schools</CardDescription>
                  </div>
                </Box>
              </CardHeader>
              <CardContent>
                <Button sx={{ width: '100%' }} size="lg">
                  Continue Setup
                </Button>
              </CardContent>
            </Card>
          </Box>
        )}
      </Box>
    </Box>
  );
}
