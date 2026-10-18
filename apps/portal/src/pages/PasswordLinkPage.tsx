import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Box from "@mui/material/Box";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PasswordLinkForm } from "@/components/auth/PasswordLinkForm";
import { useCeremonyToken } from "@/hooks/useCeremonyToken";
import { useToast } from "@/hooks/useToast";
import { ceremonyFailureCopy, type CeremonyContext } from "@/lib/auth/web-session/ceremony-copy";
import { getCeremonyService } from "@/lib/auth/web-session/ceremony-service";
import type { CeremonyFailure } from "@/lib/auth/web-session/ceremonies";

type PasswordLinkKind = "recovery" | "setup";

const TEXT: Readonly<
  Record<PasswordLinkKind, { title: string; description: string; submit: string; done: string; doneBody: string }>
> = {
  recovery: {
    title: "Reset your password",
    description: "Choose a new password for your account.",
    submit: "Reset password",
    done: "Password updated",
    doneBody: "You can now sign in with your new password.",
  },
  setup: {
    title: "Set your password",
    description: "Choose the password you will use to sign in.",
    submit: "Set password",
    done: "Password set",
    doneBody: "You can now sign in with your email and your new password.",
  },
};

/** After these outcomes the link cannot be used again, whatever the person does next. */
const TERMINAL = new Set<CeremonyFailure["kind"]>(["link-invalid", "indeterminate"]);

function LinkProblem({ message, onBack }: { message: string; onBack: () => void }) {
  return (
    <Box sx={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", p: 2 }}>
      <Card sx={{ width: "100%", maxWidth: "md" }} data-testid="password-link-problem">
        <CardHeader sx={{ textAlign: "center", alignItems: "center" }}>
          <ErrorOutlineIcon sx={{ height: 40, width: 40, color: "warning.main", mb: 1 }} aria-hidden />
          <CardTitle sx={{ fontSize: "1.375rem" }}>This link cannot be used</CardTitle>
          <CardDescription role="alert">{message}</CardDescription>
        </CardHeader>
        <CardContent sx={{ display: "flex", justifyContent: "center" }}>
          <Button onClick={onBack}>Back to sign in</Button>
        </CardContent>
      </Card>
    </Box>
  );
}

/**
 * INV-SEC-030: the page an emailed recovery or account-setup link opens. The
 * single-use token comes from the URL fragment (and leaves the address bar at
 * once), and the whole ceremony is one NestJS transition that issues no
 * session: the person signs in afterwards with the new password.
 */
export function PasswordLinkPage({ kind }: { kind: PasswordLinkKind }) {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { token, spent } = useCeremonyToken("credential");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<CeremonyFailure | null>(null);
  const text = TEXT[kind];
  const context: CeremonyContext = kind;
  const back = () => { void navigate("/auth", { replace: true }); };

  if (!token || (failure && TERMINAL.has(failure.kind))) {
    return (
      <LinkProblem
        message={ceremonyFailureCopy(failure ?? { kind: "link-invalid" }, context)}
        onBack={back}
      />
    );
  }

  const submit = async (password: string) => {
    setBusy(true);
    setFailure(null);
    try {
      const service = getCeremonyService();
      const result =
        kind === "recovery"
          ? await service.completeRecovery(token, password)
          : await service.completeSetup(token, password);
      if (result.ok) {
        spent();
        toast({ title: text.done, description: text.doneBody });
        back();
        return;
      }
      if (TERMINAL.has(result.failure.kind)) spent();
      setFailure(result.failure);
    } catch {
      // Nothing here is expected to throw; if it does, the form must not stay busy.
      setFailure({ kind: "unavailable" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <PasswordLinkForm
      title={text.title}
      description={text.description}
      submitLabel={text.submit}
      busy={busy}
      error={failure ? ceremonyFailureCopy(failure, context) : null}
      hints={failure?.hints ?? []}
      onSubmit={(password) => void submit(password)}
      onBack={back}
    />
  );
}

export default PasswordLinkPage;
