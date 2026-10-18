import Box from "@mui/material/Box";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import { useNavigate } from "react-router-dom";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CEREMONY_UNAVAILABLE_COPY, type RefusedCeremony } from "./ceremony-unavailable.copy";

interface CeremonyUnavailableProps {
  ceremony: RefusedCeremony;
}

/** A full-page explanation, with the way back to the one sign-in the web offers. */
export function CeremonyUnavailable({ ceremony }: CeremonyUnavailableProps) {
  const navigate = useNavigate();
  const copy = CEREMONY_UNAVAILABLE_COPY[ceremony];
  return (
    <Box
      data-testid="ceremony-unavailable"
      sx={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", p: 2 }}
    >
      <Card sx={{ width: "100%", maxWidth: "md" }}>
        <CardHeader sx={{ textAlign: "center", alignItems: "center" }}>
          <LockOutlinedIcon sx={{ height: 40, width: 40, color: "text.secondary", mb: 1 }} aria-hidden />
          <CardTitle sx={{ fontSize: "1.375rem" }}>{copy.title}</CardTitle>
          <CardDescription>{copy.body}</CardDescription>
        </CardHeader>
        <CardContent sx={{ display: "flex", justifyContent: "center" }}>
          <Button onClick={() => { void navigate("/auth"); }}>Back to sign in</Button>
        </CardContent>
      </Card>
    </Box>
  );
}

/** The same explanation inside a page that offers other things too. */
export function CeremonyUnavailableNotice({ ceremony }: CeremonyUnavailableProps) {
  const copy = CEREMONY_UNAVAILABLE_COPY[ceremony];
  return (
    <Alert role="status" data-testid="ceremony-unavailable-notice">
      <AlertTitle>{copy.title}</AlertTitle>
      <AlertDescription>{copy.body}</AlertDescription>
    </Alert>
  );
}
