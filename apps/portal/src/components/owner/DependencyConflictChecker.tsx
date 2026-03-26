import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import ErrorIcon from "@mui/icons-material/Error";
import InfoIcon from "@mui/icons-material/Info";
import WarningIcon from "@mui/icons-material/Warning";
import { Badge } from "@/components/ui/badge";
import { Box } from "@mui/material";

interface Dependency {
  feature: string;
  required: string;
  available: boolean;
}

interface Conflict {
  feature: string;
  reason: string;
  severity: "error" | "warning" | "info";
}

interface DependencyConflictCheckerProps {
  selectedFeatures: string[];
  availableFeatures: string[];
  currentTier: string;
}

export function DependencyConflictChecker({
  selectedFeatures,
  availableFeatures,
  currentTier,
}: DependencyConflictCheckerProps) {
  const featureDependencies: Record<string, string[]> = {
    whatsapp: ["messaging"],
    sms_advanced: ["messaging"],
    email_templates: ["messaging"],
    api_access: ["analytics"],
    custom_reports: ["analytics"],
    government_exports: ["analytics", "reporting"],
  };

  const tierRestrictions: Record<string, string[]> = {
    free: ["api_access", "custom_reports", "government_exports", "whatsapp"],
    starter: ["government_exports", "api_access"],
    professional: [],
    enterprise: [],
  };

  const checkDependencies = (): Dependency[] => {
    const missing: Dependency[] = [];

    selectedFeatures.forEach(feature => {
      const deps = featureDependencies[feature] || [];
      deps.forEach(dep => {
        if (!selectedFeatures.includes(dep)) {
          missing.push({
            feature,
            required: dep,
            available: availableFeatures.includes(dep),
          });
        }
      });
    });

    return missing;
  };

  const checkConflicts = (): Conflict[] => {
    const conflicts: Conflict[] = [];
    const restricted = tierRestrictions[currentTier] || [];

    selectedFeatures.forEach(feature => {
      if (restricted.includes(feature)) {
        conflicts.push({
          feature,
          reason: `Not available on ${currentTier} tier`,
          severity: "error",
        });
      }
    });

    if (selectedFeatures.includes("whatsapp") && selectedFeatures.includes("sms_only_mode")) {
      conflicts.push({
        feature: "whatsapp",
        reason: "Cannot enable WhatsApp with SMS-only mode active",
        severity: "error",
      });
    }

    return conflicts;
  };

  const dependencies = checkDependencies();
  const conflicts = checkConflicts();
  const hasBlockingIssues = conflicts.some(c => c.severity === "error") ||
                             dependencies.some(d => !d.available);

  if (dependencies.length === 0 && conflicts.length === 0) {
    return null;
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      {dependencies.length > 0 && (
        <Alert variant={hasBlockingIssues ? "destructive" : "default"}>
          <WarningIcon sx={{ height: 16, width: 16 }} />
          <AlertTitle>Missing Dependencies</AlertTitle>
          <AlertDescription>
            <Box sx={{ mt: 1, display: 'flex', flexDirection: 'column', gap: 1 }}>
              {dependencies.map((dep) => (
                <Box key={`${dep.feature}-${dep.required}`} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Box component="span" sx={{ fontSize: '0.875rem' }}>
                    <strong>{dep.feature}</strong> requires <strong>{dep.required}</strong>
                  </Box>
                  <Badge variant={dep.available ? "outline" : "destructive"}>
                    {dep.available ? "Enable to continue" : "Not available"}
                  </Badge>
                </Box>
              ))}
            </Box>
          </AlertDescription>
        </Alert>
      )}

      {conflicts.map((conflict) => (
        <Alert key={`${conflict.feature}-${conflict.reason}`} variant={conflict.severity === "error" ? "destructive" : "default"}>
          {conflict.severity === "error" && <ErrorIcon sx={{ height: 16, width: 16 }} />}
          {conflict.severity === "warning" && <WarningIcon sx={{ height: 16, width: 16 }} />}
          {conflict.severity === "info" && <InfoIcon sx={{ height: 16, width: 16 }} />}
          <AlertTitle>
            {conflict.severity === "error" ? "Conflict" : "Warning"}
          </AlertTitle>
          <AlertDescription>
            <strong>{conflict.feature}:</strong> {conflict.reason}
          </AlertDescription>
        </Alert>
      ))}

      {hasBlockingIssues && (
        <Alert variant="destructive">
          <ErrorIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>
            Cannot save with unresolved blocking issues. Please resolve the errors above.
          </AlertDescription>
        </Alert>
      )}
    </Box>
  );
}
