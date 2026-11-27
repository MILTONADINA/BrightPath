import { useEffect, useRef } from "react";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import SecurityIcon from "@mui/icons-material/Security";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import type { SessionSettings } from "@/hooks/useSessionManagement";

/** Visual order, so focus lands on the FIRST invalid control (WCAG 2.2). */
const FIELD_ORDER = [
  "idle_timeout_minutes",
  "absolute_timeout_hours",
  "remember_me_days",
  "max_concurrent_sessions",
] as const;

/** Inline, announced field error: icon + text, never colour alone. */
function FieldError({ field, message }: { field: string; message?: string }) {
  if (!message) return null;
  return (
    <Box
      id={`${field}-error`}
      role="alert"
      sx={{ display: "flex", alignItems: "center", gap: 0.5, mt: 0.5, color: "error.main", fontSize: "0.875rem" }}
    >
      <ErrorOutlineIcon fontSize="small" aria-hidden />
      <span>{message}</span>
    </Box>
  );
}

interface SecuritySettingsTabProps {
  mergedSettings: Partial<SessionSettings> & Record<string, unknown>;
  localSettings: Partial<SessionSettings>;
  setLocalSettings: React.Dispatch<React.SetStateAction<Partial<SessionSettings>>>;
  handleSaveSettings: () => void;
  isSaving: boolean;
  sessionPolicyEnforced: boolean;
  /** Field path -> safe message from the typed validation failure. */
  fieldErrors?: Record<string, string>;
}

export function SecuritySettingsTab({
  mergedSettings,
  localSettings,
  setLocalSettings,
  handleSaveSettings,
  isSaving,
  sessionPolicyEnforced,
  fieldErrors = {},
}: SecuritySettingsTabProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const first = FIELD_ORDER.find((field) => fieldErrors[field]);
    if (!first) return;
    rootRef.current?.querySelector<HTMLElement>(`[data-field="${first}"]`)?.focus();
  }, [fieldErrors]);
  const fieldProps = (field: (typeof FIELD_ORDER)[number]) => ({
    "data-field": field,
    tabIndex: -1,
    "aria-invalid": fieldErrors[field] ? true : undefined,
    "aria-describedby": fieldErrors[field] ? `${field}-error` : undefined,
  });
  return (
    <Box ref={rootRef} sx={{ display: "contents" }}>
      {!sessionPolicyEnforced && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          Session timeout and concurrency limits are stored but not enforced in this deployment.
          These controls are read-only until server enforcement is available.
        </Alert>
      )}
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <AccessTimeIcon sx={{ height: 20, width: 20 }} />
            Session Timeouts
          </CardTitle>
          <CardDescription>
            Configure automatic logout settings for security
          </CardDescription>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <div {...fieldProps("idle_timeout_minutes")}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
                <Label>Idle Timeout</Label>
                <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  {mergedSettings.idle_timeout_minutes} minutes
                </Box>
              </Box>
              <Slider
                value={[mergedSettings.idle_timeout_minutes || 30]}
                disabled={!sessionPolicyEnforced}
                onValueChange={([v]) =>
                  setLocalSettings((s) => ({
                    ...s,
                    idle_timeout_minutes: v,
                  }))
                }
                min={5}
                max={120}
                step={5}
              />
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 0.5 }}>
                Automatically log out after this period of inactivity
              </Box>
              <FieldError field="idle_timeout_minutes" message={fieldErrors.idle_timeout_minutes} />
            </div>

            <div {...fieldProps("absolute_timeout_hours")}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
                <Label>Max Session Length</Label>
                <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  {mergedSettings.absolute_timeout_hours} hours
                </Box>
              </Box>
              <Slider
                value={[mergedSettings.absolute_timeout_hours || 24]}
                disabled={!sessionPolicyEnforced}
                onValueChange={([v]) =>
                  setLocalSettings((s) => ({
                    ...s,
                    absolute_timeout_hours: v,
                  }))
                }
                min={1}
                max={168}
                step={1}
              />
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 0.5 }}>
                Maximum time before requiring re-authentication
              </Box>
              <FieldError field="absolute_timeout_hours" message={fieldErrors.absolute_timeout_hours} />
            </div>

            <div {...fieldProps("remember_me_days")}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
                <Label>Remember Me Duration</Label>
                <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  {mergedSettings.remember_me_days} days
                </Box>
              </Box>
              <Slider
                value={[mergedSettings.remember_me_days || 30]}
                disabled={!sessionPolicyEnforced}
                onValueChange={([v]) =>
                  setLocalSettings((s) => ({ ...s, remember_me_days: v }))
                }
                min={1}
                max={90}
                step={1}
              />
              <FieldError field="remember_me_days" message={fieldErrors.remember_me_days} />
            </div>
          </Box>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <SecurityIcon sx={{ height: 20, width: 20 }} />
            Advanced Security
          </CardTitle>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box {...fieldProps("max_concurrent_sessions")} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <Label>Maximum Concurrent Sessions</Label>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                Limit how many devices can be signed in at once
              </Box>
            </div>
            <Input
              type="number"
              disabled={!sessionPolicyEnforced}
              sx={{ width: 80 }}
              value={mergedSettings.max_concurrent_sessions || 5}
              onChange={(e) =>
                setLocalSettings((s) => ({
                  ...s,
                  max_concurrent_sessions: parseInt(e.target.value),
                }))
              }
              min={1}
              max={10}
            />
          </Box>
          <FieldError field="max_concurrent_sessions" message={fieldErrors.max_concurrent_sessions} />
        </CardContent>
      </Card>

      {Object.keys(localSettings).length > 0 && (
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
          <Button variant="outline" onClick={() => setLocalSettings({})}>
            Cancel
          </Button>
          <Button
            onClick={handleSaveSettings}
            disabled={isSaving || !sessionPolicyEnforced}
          >
            Save Changes
          </Button>
        </Box>
      )}
    </Box>
  );
}
