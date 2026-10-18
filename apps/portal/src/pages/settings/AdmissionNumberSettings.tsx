import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { fetchAdmissionNumberFormat, upsertAdmissionNumberFormat } from "@/lib/api/settings";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/useToast";
import Box from "@mui/material/Box";
import Alert from "@mui/material/Alert";
import AlertTitle from "@mui/material/AlertTitle";
import Tooltip from "@mui/material/Tooltip";

export default function AdmissionNumberSettings() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [formatPattern, setFormatPattern] = useState("");
  const [preview, setPreview] = useState("");

  const { data: format } = useQuery({
    queryKey: ["admission-format", profile?.tenant_id],
    queryFn: () => fetchAdmissionNumberFormat(),
    enabled: !!profile?.tenant_id,
  });

  useEffect(() => {
    if (format?.format_pattern) {
      setFormatPattern(format.format_pattern);
    }
  }, [format]);

  const generatePreview = (pattern: string) => {
    const year = new Date().getFullYear();
    const level = "P";
    const counter = "0001";

    const result = pattern
      .replace("{YEAR}", year.toString())
      .replace("{LEVEL}", level)
      .replace(/\{COUNTER:(\d+)\}/, (_, digits) => counter.padStart(parseInt(digits), "0"));

    setPreview(result);
  };

  const saveFormat = useMutation({
    mutationFn: async () => {
      await upsertAdmissionNumberFormat({
        id: format?.id,
        tenant_id: profile?.tenant_id ?? undefined,
        format_pattern: formatPattern,
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["admission-format"] });
      toast({ title: "Format saved successfully" });
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to save format",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <div>
        <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Admission Number Configuration</Box>
        <Box component="p" sx={{ color: 'text.secondary' }}>
          Configure how admission numbers are generated
        </Box>
      </div>

      <Alert severity="info">
        <AlertTitle>Coming soon</AlertTitle>
        Saving a custom admission-number format is not yet available. Configuring
        and persisting the format pattern will be enabled in an upcoming release.
      </Alert>

      <Card>
        <CardHeader>
          <CardTitle>Format Pattern</CardTitle>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <div>
            <Label htmlFor="pattern">Pattern</Label>
            <Input
              id="pattern"
              value={formatPattern}
              onChange={(e) => {
                setFormatPattern(e.target.value);
                generatePreview(e.target.value);
              }}
              placeholder="{YEAR}-{LEVEL}-{COUNTER:4}"
            />
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 0.5 }}>
              Available variables: {"{YEAR}"}, {"{LEVEL}"}, {"{COUNTER:digits}"}
            </Box>
          </div>

          {preview && (
            <div>
              <Label>Preview</Label>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 0.5 }}>
                <Badge variant="secondary" sx={{ fontSize: '1.125rem', px: 2, py: 1 }}>
                  {preview}
                </Badge>
              </Box>
            </div>
          )}

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Tooltip title="Saving formats is coming soon">
              <Box component="span">
                <Button
                  onClick={() => saveFormat.mutate()}
                  disabled
                >
                  Save Format
                </Button>
              </Box>
            </Tooltip>
            <Button
              variant="outline"
              onClick={() => generatePreview(formatPattern)}
              disabled={!formatPattern}
            >
              Generate Preview
            </Button>
          </Box>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Level Prefixes</CardTitle>
        </CardHeader>
        <CardContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
              <Box component="span" sx={{ fontWeight: 500 }}>Primary</Box>
              <Badge>P</Badge>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
              <Box component="span" sx={{ fontWeight: 500 }}>Secondary</Box>
              <Badge>S</Badge>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
              <Box component="span" sx={{ fontWeight: 500 }}>University</Box>
              <Badge>U</Badge>
            </Box>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
