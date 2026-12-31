import { useEffect, useState } from "react";
import { Alert } from "@mui/material";
import { backendApi } from "@/lib/api/backendApi";
import { identityCall } from "@/lib/api/identity/identity-api";

/** Feature 21 P3-34: the held guardian is told that access is paused, never why. */
export function GuardianAccessPausedNotice() {
  const [learners, setLearners] = useState<string[]>([]);
  useEffect(() => {
    let current = true;
    void identityCall((headers) =>
      backendApi.get<{ items: { learner: string }[] }>("/identity/me/guardian-access", { headers })
    )
      .then((data) => {
        if (current) setLearners((data?.items ?? []).map((i) => i.learner));
      })
      .catch(() => {
        // The notice is information only; access is refused by the server.
      });
    return () => {
      current = false;
    };
  }, []);
  if (learners.length === 0) return null;
  return (
    <Alert severity="warning">
      Your access to {learners.join(", ")} is paused. Contact the school.
    </Alert>
  );
}
