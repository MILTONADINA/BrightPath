import { useEffect, useState, type ReactNode } from "react";
import BusinessIcon from "@mui/icons-material/Business";
import SchoolIcon from "@mui/icons-material/School";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getPortalAuthUser } from "@/lib/bff/web-session/principal-identity"; // FR-005
import { onActivate } from "@/lib/a11y/activate";
import Box from "@mui/material/Box";

type Choice = "group" | "standalone";

function ChoiceCard({ icon, title, description, onSelect }: {
  icon: ReactNode;
  title: string;
  description: string;
  onSelect: () => void;
}) {
  return (
    <Card sx={{ transition: 'color 150ms, background-color 150ms', cursor: 'pointer', border: 2, borderColor: 'primary.light', '&:hover': { borderColor: 'primary.main' } }} role="button" tabIndex={0} onClick={onSelect} onKeyDown={onActivate(onSelect)}>
      <CardHeader>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <Box sx={{ p: 1.5, borderRadius: '8px', bgcolor: 'primary.light', opacity: 0.1 }}>
            {icon}
          </Box>
          <div>
            <CardTitle>{title}</CardTitle>
            <CardDescription>{description}</CardDescription>
          </div>
        </Box>
      </CardHeader>
      <CardContent>
        <Button sx={{ width: '100%' }} size="lg">
          Continue Setup
        </Button>
      </CardContent>
    </Card>
  );
}

export default function OnboardingWelcome() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [choice, setChoice] = useState<Choice | null>(null);
  const [fullName, setFullName] = useState("");

  useEffect(() => {
    // Pre-select a card only when the surface deep-links via ?choice=; otherwise
    // the page shows both cards as a live chooser (no onboarding_choice metadata
    // is ever written, so there is nothing to fall back to).
    const choiceParam = searchParams.get("choice");
    if (choiceParam === "group" || choiceParam === "standalone") {
      setChoice(choiceParam);
    }

    // Greet the signed-in user by name when available.
    // FR-005: BFF mode's principal carries no profile metadata, so the
    // greeting stays generic there; the transitional path reads the name.
    getPortalAuthUser().then(({ user, error }) => {
      if (error) return;
      if (user) {
        setFullName(String(user.user_metadata?.full_name ?? ""));
      }
    }).catch(() => {
      // The greeting is optional; leave the name empty when the lookup fails.
    });
  }, [searchParams]);

  const handleChoice = (selectedChoice: Choice) => {
    void navigate(selectedChoice === "standalone"
      ? "/onboarding/standalone/school"
      : "/onboarding/group/organization"); // void: navigate does not reject
  };

  const standaloneCard = (
    <ChoiceCard
      icon={<SchoolIcon sx={{ height: 32, width: 32, color: 'primary.main' }} />}
      title="Set up your school"
      description="Configure your school's basic information"
      onSelect={() => handleChoice("standalone")}
    />
  );
  const groupCard = (
    <ChoiceCard
      icon={<BusinessIcon sx={{ height: 32, width: 32, color: 'primary.main' }} />}
      title="Create your organization"
      description="Set up your group and add schools"
      onSelect={() => handleChoice("group")}
    />
  );

  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: 'background.default', p: 2 }}>
      <Box sx={{ width: '100%', maxWidth: '56rem' }}>
        <Box sx={{ textAlign: 'center', mb: 4 }}>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700, mb: 1 }}>Welcome to BrightPath{fullName ? `, ${fullName}` : ""}!</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>Let's get you set up</Box>
        </Box>

        {choice === "standalone" ? (
          <Box sx={{ maxWidth: '42rem', mx: 'auto' }}>{standaloneCard}</Box>
        ) : choice === "group" ? (
          <Box sx={{ maxWidth: '42rem', mx: 'auto' }}>{groupCard}</Box>
        ) : (
          <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' }, display: 'grid', gap: 3 }}>
            {standaloneCard}
            {groupCard}
          </Box>
        )}
      </Box>
    </Box>
  );
}
