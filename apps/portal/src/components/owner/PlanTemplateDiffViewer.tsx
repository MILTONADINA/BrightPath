import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import AddIcon from "@mui/icons-material/Add";
import EditIcon from "@mui/icons-material/Edit";
import RemoveIcon from "@mui/icons-material/Remove";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Box } from "@mui/material";

interface DiffItem {
  field: string;
  oldValue: unknown;
  newValue: unknown;
  changeType: "added" | "removed" | "changed";
}

interface VersionData {
  name?: string;
  version?: number;
  features?: Record<string, unknown>;
  parameters?: Record<string, unknown>;
  pricing?: unknown;
}

interface PlanTemplateDiffViewerProps {
  oldVersion: VersionData;
  newVersion: VersionData;
}

export function PlanTemplateDiffViewer({ oldVersion, newVersion }: PlanTemplateDiffViewerProps) {
  const getDiffs = (): DiffItem[] => {
    const diffs: DiffItem[] = [];

    const oldFeatures = oldVersion?.features || {};
    const newFeatures = newVersion?.features || {};
    const allFeatureKeys = new Set([...Object.keys(oldFeatures), ...Object.keys(newFeatures)]);

    allFeatureKeys.forEach(key => {
      const oldVal = oldFeatures[key];
      const newVal = newFeatures[key];

      if (oldVal === undefined && newVal !== undefined) {
        diffs.push({ field: `features.${key}`, oldValue: null, newValue: newVal, changeType: "added" });
      } else if (oldVal !== undefined && newVal === undefined) {
        diffs.push({ field: `features.${key}`, oldValue: oldVal, newValue: null, changeType: "removed" });
      } else if (JSON.stringify(oldVal) !== JSON.stringify(newVal)) {
        diffs.push({ field: `features.${key}`, oldValue: oldVal, newValue: newVal, changeType: "changed" });
      }
    });

    const oldParams = oldVersion?.parameters || {};
    const newParams = newVersion?.parameters || {};
    const allParamKeys = new Set([...Object.keys(oldParams), ...Object.keys(newParams)]);

    allParamKeys.forEach(key => {
      const oldVal = oldParams[key];
      const newVal = newParams[key];

      if (oldVal === undefined && newVal !== undefined) {
        diffs.push({ field: `parameters.${key}`, oldValue: null, newValue: newVal, changeType: "added" });
      } else if (oldVal !== undefined && newVal === undefined) {
        diffs.push({ field: `parameters.${key}`, oldValue: oldVal, newValue: null, changeType: "removed" });
      } else if (JSON.stringify(oldVal) !== JSON.stringify(newVal)) {
        diffs.push({ field: `parameters.${key}`, oldValue: oldVal, newValue: newVal, changeType: "changed" });
      }
    });

    if (JSON.stringify(oldVersion?.pricing) !== JSON.stringify(newVersion?.pricing)) {
      diffs.push({
        field: "pricing",
        oldValue: oldVersion?.pricing,
        newValue: newVersion?.pricing,
        changeType: "changed"
      });
    }

    return diffs;
  };

  const diffs = getDiffs();

  const getChangeIcon = (changeType: string) => {
    switch (changeType) {
      case "added":
        return <AddIcon sx={{ height: 16, width: 16, color: 'success.main' }} />;
      case "removed":
        return <RemoveIcon sx={{ height: 16, width: 16, color: 'error.main' }} />;
      case "changed":
        return <EditIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />;
      default:
        return null;
    }
  };

  const getChangeBadge = (changeType: string) => {
    const variants: Record<string, "default" | "destructive" | "secondary" | "outline"> = {
      added: "default",
      removed: "destructive",
      changed: "secondary",
    };
    return (
      <Badge variant={variants[changeType] || "outline"}>
        {changeType}
      </Badge>
    );
  };

  if (diffs.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>No Changes</CardTitle>
          <CardDescription>The versions are identical</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Version Comparison</CardTitle>
        <CardDescription>
          Comparing {oldVersion?.name} v{oldVersion?.version} {"->"} v{newVersion?.version}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ScrollArea sx={{ height: '400px', pr: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {diffs.map((diff, index) => (
              <Box key={diff.field} sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    {getChangeIcon(diff.changeType)}
                    <Box component="span" sx={{ fontWeight: 500, fontSize: '0.875rem' }}>{diff.field}</Box>
                  </Box>
                  {getChangeBadge(diff.changeType)}
                </Box>

                <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2, pl: 3 }}>
                  {diff.oldValue !== null && (
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                      <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Old Value</Box>
                      <Box component="pre" sx={{ fontSize: '0.75rem', bgcolor: 'grey.100', p: 1, borderRadius: 1 }}>
                        {JSON.stringify(diff.oldValue, null, 2)}
                      </Box>
                    </Box>
                  )}
                  {diff.newValue !== null && (
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                      <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>New Value</Box>
                      <Box component="pre" sx={{ fontSize: '0.75rem', bgcolor: 'grey.100', p: 1, borderRadius: 1 }}>
                        {JSON.stringify(diff.newValue, null, 2)}
                      </Box>
                    </Box>
                  )}
                </Box>

                {index < diffs.length - 1 && <Separator sx={{ mt: 2 }} />}
              </Box>
            ))}
          </Box>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
