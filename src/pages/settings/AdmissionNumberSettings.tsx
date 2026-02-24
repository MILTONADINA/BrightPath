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
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admission-format"] });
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
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Admission Number Configuration</h1>
        <p className="text-muted-foreground">
          Configure how admission numbers are generated
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Format Pattern</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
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
            <p className="text-sm text-muted-foreground mt-1">
              Available variables: {"{YEAR}"}, {"{LEVEL}"}, {"{COUNTER:digits}"}
            </p>
          </div>

          {preview && (
            <div>
              <Label>Preview</Label>
              <div className="flex items-center gap-2 mt-1">
                <Badge variant="secondary" className="text-lg px-4 py-2">
                  {preview}
                </Badge>
              </div>
            </div>
          )}

          <div className="flex items-center gap-2">
            <Button
              onClick={() => saveFormat.mutate()}
              disabled={saveFormat.isPending || !formatPattern}
            >
              Save Format
            </Button>
            <Button
              variant="outline"
              onClick={() => generatePreview(formatPattern)}
              disabled={!formatPattern}
            >
              Generate Preview
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Level Prefixes</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            <div className="flex items-center justify-between p-3 border rounded-lg">
              <span className="font-medium">Primary</span>
              <Badge>P</Badge>
            </div>
            <div className="flex items-center justify-between p-3 border rounded-lg">
              <span className="font-medium">Secondary</span>
              <Badge>S</Badge>
            </div>
            <div className="flex items-center justify-between p-3 border rounded-lg">
              <span className="font-medium">University</span>
              <Badge>U</Badge>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
