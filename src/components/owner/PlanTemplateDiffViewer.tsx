import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import AddIcon from "@mui/icons-material/Add";
import EditIcon from "@mui/icons-material/Edit";
import RemoveIcon from "@mui/icons-material/Remove";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";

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
    
    // Compare features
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
    
    // Compare parameters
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
    
    // Compare pricing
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
        return <AddIcon className="h-4 w-4 text-success" />;
      case "removed":
        return <RemoveIcon className="h-4 w-4 text-destructive" />;
      case "changed":
        return <EditIcon className="h-4 w-4 text-warning" />;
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
          Comparing {oldVersion?.name} v{oldVersion?.version} → v{newVersion?.version}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ScrollArea className="h-[400px] pr-4">
          <div className="space-y-4">
            {diffs.map((diff, index) => (
              <div key={index} className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {getChangeIcon(diff.changeType)}
                    <span className="font-medium text-sm">{diff.field}</span>
                  </div>
                  {getChangeBadge(diff.changeType)}
                </div>
                
                <div className="grid grid-cols-2 gap-4 pl-6">
                  {diff.oldValue !== null && (
                    <div className="space-y-1">
                      <p className="text-xs text-muted-foreground">Old Value</p>
                      <pre className="text-xs bg-muted p-2 rounded">
                        {JSON.stringify(diff.oldValue, null, 2)}
                      </pre>
                    </div>
                  )}
                  {diff.newValue !== null && (
                    <div className="space-y-1">
                      <p className="text-xs text-muted-foreground">New Value</p>
                      <pre className="text-xs bg-muted p-2 rounded">
                        {JSON.stringify(diff.newValue, null, 2)}
                      </pre>
                    </div>
                  )}
                </div>
                
                {index < diffs.length - 1 && <Separator className="mt-4" />}
              </div>
            ))}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
