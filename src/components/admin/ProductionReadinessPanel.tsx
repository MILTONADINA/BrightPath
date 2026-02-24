import { useState } from "react";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import DownloadIcon from "@mui/icons-material/Download";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import SettingsIcon from "@mui/icons-material/Settings";
import WarningIcon from "@mui/icons-material/Warning";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { validator, ValidationResult } from "@/lib/productionValidation";
import { useToast } from "@/hooks/useToast";
import { DeploymentReadinessPanel } from "./DeploymentReadinessPanel";
import { getErrorMessage } from "@/lib/error-utils";
import { downloadBlob } from "@/lib/utils/download";
import { Rocket } from "lucide-react";

export function ProductionReadinessPanel() {
  return (
    <Tabs defaultValue="overview" className="space-y-6">
      <TabsList>
        <TabsTrigger value="overview">
          <SettingsIcon className="h-4 w-4 mr-2" />
          Quick Check
        </TabsTrigger>
        <TabsTrigger value="deployment">
          <Rocket className="h-4 w-4 mr-2" />
          Deployment Testing
        </TabsTrigger>
      </TabsList>

      <TabsContent value="overview">
        <QuickValidationPanel />
      </TabsContent>

      <TabsContent value="deployment">
        <DeploymentReadinessPanel />
      </TabsContent>
    </Tabs>
  );
}

function QuickValidationPanel() {
  const [results, setResults] = useState<ValidationResult[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const { toast } = useToast();

  const runValidation = async () => {
    setIsRunning(true);
    try {
      const validationResults = await validator.runAllChecks();
      setResults(validationResults);

      const failed = validationResults.filter(
        (r) => r.status === "fail"
      ).length;

      toast({
        title: failed === 0 ? "Validation Complete" : "Issues Found",
        description:
          failed === 0
            ? "System is ready for production"
            : `${failed} critical issues need attention`,
        variant: failed === 0 ? "default" : "destructive",
      });
    } catch (error: unknown) {
      import("@/lib/production-logger").then(({ prodConsole }) => {
        prodConsole.error("Validation failed:", error);
      });
      toast({
        title: "Validation Failed",
        description: getErrorMessage(error),
        variant: "destructive",
      });
    } finally {
      setIsRunning(false);
    }
  };

  const downloadReport = () => {
    const report = validator.generateReport();
    const blob = new Blob([report], { type: "text/markdown" });
    downloadBlob(
      blob,
      `production-readiness-${new Date().toISOString().split("T")[0]}.md`
    );
  };

  const getStatusIcon = (status: ValidationResult["status"]) => {
    switch (status) {
      case "pass":
        return <CheckCircleIcon className="h-5 w-5 text-green-600" />;
      case "warning":
        return <WarningIcon className="h-5 w-5 text-yellow-600" />;
      case "fail":
        return <CancelIcon className="h-5 w-5 text-red-600" />;
    }
  };

  const getStatusBadge = (status: ValidationResult["status"]) => {
    const variants: Record<string, "default" | "secondary" | "destructive"> = {
      pass: "default",
      warning: "secondary",
      fail: "destructive",
    };

    return (
      <Badge variant={variants[status]} className="ml-2">
        {status.toUpperCase()}
      </Badge>
    );
  };

  const passed = results.filter((r) => r.status === "pass").length;
  const warnings = results.filter((r) => r.status === "warning").length;
  const failed = results.filter((r) => r.status === "fail").length;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Production Readiness Validation</CardTitle>
        <CardDescription>
          Run comprehensive checks to ensure system is ready for production
          deployment
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex gap-2">
          <Button
            onClick={runValidation}
            disabled={isRunning}
            className="flex-1"
          >
            {isRunning ? (
              <>
                <CircularProgress className="mr-2 h-4 w-4 animate-spin" />
                Running Validation...
              </>
            ) : (
              <>
                <PlayArrowIcon className="mr-2 h-4 w-4" />
                Run Validation
              </>
            )}
          </Button>

          {results.length > 0 && (
            <Button onClick={downloadReport} variant="outline">
              <DownloadIcon className="mr-2 h-4 w-4" />
              Download Report
            </Button>
          )}
        </div>

        {results.length > 0 && (
          <>
            <Alert>
              <AlertDescription>
                <div className="flex items-center justify-between">
                  <span className="font-semibold">
                    Overall Status:{" "}
                    {failed === 0
                      ? warnings === 0
                        ? "✅ READY"
                        : "⚠️ READY WITH WARNINGS"
                      : "❌ NOT READY"}
                  </span>
                  <div className="flex gap-4 text-sm">
                    <span className="text-green-600">✅ {passed}</span>
                    <span className="text-yellow-600">⚠️ {warnings}</span>
                    <span className="text-red-600">❌ {failed}</span>
                  </div>
                </div>
              </AlertDescription>
            </Alert>

            <div className="space-y-3">
              {results.map((result) => (
                <Card key={result.category}>
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-2">
                        {getStatusIcon(result.status)}
                        <CardTitle className="text-base">
                          {result.category}
                        </CardTitle>
                        {getStatusBadge(result.status)}
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="pb-3">
                    <p className="text-sm text-muted-foreground mb-2">
                      {result.message}
                    </p>
                    {!!result.details && (
                      <details className="text-xs">
                        <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
                          View details
                        </summary>
                        <pre className="mt-2 p-2 bg-muted rounded overflow-x-auto">
                          {
                            (() => {
                              try {
                                return typeof result.details === "string"
                                  ? result.details
                                  : JSON.stringify(result.details, null, 2);
                              } catch {
                                return "Details unavailable";
                              }
                            })() as string
                          }
                        </pre>
                      </details>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          </>
        )}

        {results.length === 0 && !isRunning && (
          <Alert>
            <AlertDescription>
              Click "Run Validation" to check production readiness. This will
              verify:
              <ul className="list-disc list-inside mt-2 space-y-1">
                <li>Database connectivity</li>
                <li>RLS policies</li>
                <li>Data integrity</li>
                <li>Query performance</li>
                <li>Security settings</li>
                <li>Integration configuration</li>
                <li>Authentication setup</li>
                <li>Environment configuration</li>
                <li>Error handling</li>
                <li>Accessibility</li>
                <li>Responsive design</li>
              </ul>
            </AlertDescription>
          </Alert>
        )}
      </CardContent>
    </Card>
  );
}
