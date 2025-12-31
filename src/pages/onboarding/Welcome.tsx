import { useEffect, useState } from "react";
import BusinessIcon from "@mui/icons-material/Business";
import SchoolIcon from "@mui/icons-material/School";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";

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
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
          <p className="mt-4 text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <div className="w-full max-w-4xl">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold mb-2">Welcome to SchoolHub{fullName ? `, ${fullName}` : ""}!</h1>
          <p className="text-muted-foreground">Let's get you set up</p>
        </div>

        {choice === "standalone" ? (
          <div className="max-w-2xl mx-auto">
            <Card className="border-2 border-primary/20 hover:border-primary/40 transition-colors cursor-pointer" onClick={() => handleChoice("standalone")}>
              <CardHeader>
                <div className="flex items-center gap-4">
                  <div className="p-3 rounded-lg bg-primary/10">
                    <SchoolIcon className="h-8 w-8 text-primary" />
                  </div>
                  <div>
                    <CardTitle>Set up your school</CardTitle>
                    <CardDescription>Configure your school's basic information</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <Button className="w-full" size="lg">
                  Continue Setup
                </Button>
              </CardContent>
            </Card>
          </div>
        ) : (
          <div className="max-w-2xl mx-auto">
            <Card className="border-2 border-primary/20 hover:border-primary/40 transition-colors cursor-pointer" onClick={() => handleChoice("group")}>
              <CardHeader>
                <div className="flex items-center gap-4">
                  <div className="p-3 rounded-lg bg-primary/10">
                    <BusinessIcon className="h-8 w-8 text-primary" />
                  </div>
                  <div>
                    <CardTitle>Create your organization</CardTitle>
                    <CardDescription>Set up your group and add schools</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <Button className="w-full" size="lg">
                  Continue Setup
                </Button>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
