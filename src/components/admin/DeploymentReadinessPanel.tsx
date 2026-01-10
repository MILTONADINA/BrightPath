import { useState } from "react";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import DownloadIcon from "@mui/icons-material/Download";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import WarningIcon from "@mui/icons-material/Warning";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { validator, ValidationResult } from "@/lib/productionValidation";
import { toast } from "sonner";
import { downloadBlob } from "@/lib/utils/download";

export function DeploymentReadinessPanel() {
  const [isRunning, setIsRunning] = useState(false);
  const [results, setResults] = useState<ValidationResult[]>([]);
  const [score, setScore] = useState<number | null>(null);

  const runTests = async () => {
    setIsRunning(true);
    setResults([]);
    setScore(null);

    try {
      const testResults = await validator.runAllChecks();
      setResults(testResults);
      setScore(validator.getScore());

      const failed = testResults.filter((r) => r.status === "fail").length;
      if (failed === 0) {
        toast.success("All deployment readiness checks passed!");
      } else {
        toast.error(`${failed} critical checks failed`);
      }
    } catch (error) {
      toast.error("Failed to run deployment checks");
      import("@/lib/production-logger").then(({ prodConsole }) => {
        prodConsole.error("Deployment check failed:", error);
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
      `deployment-readiness-${new Date().toISOString().split("T")[0]}.md`
    );
    toast.success("Report downloaded");
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "pass":
        return <CheckCircleIcon className="h-5 w-5 text-green-500" />;
      case "warning":
        return <WarningIcon className="h-5 w-5 text-yellow-500" />;
      case "fail":
        return <CancelIcon className="h-5 w-5 text-red-500" />;
      default:
        return null;
    }
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<
      string,
      "default" | "secondary" | "destructive" | "outline"
    > = {
      pass: "default",
      warning: "secondary",
      fail: "destructive",
    };

    return (
      <Badge variant={variants[status] || "outline"}>
        {status.toUpperCase()}
      </Badge>
    );
  };

  const passedCount = results.filter((r) => r.status === "pass").length;
  const warningCount = results.filter((r) => r.status === "warning").length;
  const failedCount = results.filter((r) => r.status === "fail").length;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Deployment Readiness Testing</CardTitle>
          <CardDescription>
            Run comprehensive checks to verify your application is ready for
            production deployment
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3 sm:gap-4">
            <Button
              onClick={runTests}
              disabled={isRunning}
              className="w-full sm:w-auto min-h-[48px] sm:min-h-[44px] text-base sm:text-sm touch-manipulation"
            >
              {isRunning ? (
                <>
                  <CircularProgress className="mr-2.5 sm:mr-2 h-5 w-5 sm:h-4 sm:w-4 animate-spin" />
                  Running Tests...
                </>
              ) : (
                <>
                  <PlayArrowIcon className="mr-2.5 sm:mr-2 h-5 w-5 sm:h-4 sm:w-4" />
                  Run Deployment Tests
                </>
              )}
            </Button>

            {results.length > 0 && (
              <Button
                onClick={downloadReport}
                variant="outline"
                className="w-full sm:w-auto min-h-[48px] sm:min-h-[44px] text-base sm:text-sm touch-manipulation"
              >
                <DownloadIcon className="mr-2.5 sm:mr-2 h-5 w-5 sm:h-4 sm:w-4" />
                Download Report
              </Button>
            )}
          </div>

          {score !== null && (
            <div className="space-y-3 sm:space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-base sm:text-sm font-medium">
                  Deployment Readiness Score
                </span>
                <span className="text-2xl sm:text-xl md:text-2xl font-bold">
                  {score}%
                </span>
              </div>
              <Progress value={score} className="h-3 sm:h-2" />

              <div className="grid grid-cols-3 gap-4 sm:gap-3 pt-3 sm:pt-2">
                <div className="text-center">
                  <div className="text-2xl sm:text-xl md:text-2xl font-bold text-green-600">
                    {passedCount}
                  </div>
                  <div className="text-sm sm:text-xs text-muted-foreground">
                    Passed
                  </div>
                </div>
                <div className="text-center">
                  <div className="text-2xl sm:text-xl md:text-2xl font-bold text-yellow-600">
                    {warningCount}
                  </div>
                  <div className="text-sm sm:text-xs text-muted-foreground">
                    Warnings
                  </div>
                </div>
                <div className="text-center">
                  <div className="text-2xl sm:text-xl md:text-2xl font-bold text-red-600">
                    {failedCount}
                  </div>
                  <div className="text-sm sm:text-xs text-muted-foreground">
                    Failed
                  </div>
                </div>
              </div>
            </div>
          )}

          {failedCount === 0 && results.length > 0 && (
            <Alert>
              <CheckCircleIcon className="h-4 w-4" />
              <AlertDescription>
                {warningCount === 0
                  ? "✅ Your application is ready for production deployment!"
                  : "⚠️ Your application is ready with some warnings. Review them before deploying."}
              </AlertDescription>
            </Alert>
          )}

          {failedCount > 0 && (
            <Alert variant="destructive">
              <CancelIcon className="h-4 w-4" />
              <AlertDescription>
                ❌ {failedCount} critical issue(s) must be resolved before
                deployment
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {results.length > 0 && (
        <div className="space-y-4">
          <h3 className="text-lg font-semibold">Test Results</h3>

          {results.map((result) => (
            <Card key={result.category}>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    {getStatusIcon(result.status)}
                    <CardTitle className="text-base">
                      {result.category}
                    </CardTitle>
                  </div>
                  {getStatusBadge(result.status)}
                </div>
              </CardHeader>
              <CardContent className="space-y-2">
                <p className="text-sm text-muted-foreground">
                  {result.message}
                </p>

                {!!result.details && (
                  <details className="text-xs">
                    <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
                      View details
                    </summary>
                    <pre className="mt-2 rounded bg-muted p-2 overflow-x-auto">
                      {
                        (() => {
                          try {
                            return String(
                              typeof result.details === "string"
                                ? result.details
                                : JSON.stringify(result.details, null, 2)
                            );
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
      )}

      <Card>
        <CardHeader>
          <CardTitle>Deployment Options</CardTitle>
          <CardDescription>
            This application can be deployed to various platforms
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-3">
            <div>
              <h4 className="font-medium mb-1">
                Current Platform (Recommended)
              </h4>
              <p className="text-sm text-muted-foreground">
                Deployed with Supabase backend - Fully configured and ready
              </p>
            </div>

            <div>
              <h4 className="font-medium mb-1">
                Alternative Deployment Options
              </h4>
              <ul className="text-sm text-muted-foreground space-y-1 list-disc list-inside">
                <li>Vercel - Connect GitHub repo and deploy</li>
                <li>Netlify - Connect GitHub repo and deploy</li>
                <li>AWS Amplify - Connect GitHub repo and deploy</li>
                <li>
                  Self-hosted - Clone repo, build, and host on your own
                  infrastructure
                </li>
              </ul>
            </div>

            <Alert>
              <AlertDescription className="text-xs">
                <strong>Note:</strong> This app uses Supabase for backend
                services. To deploy elsewhere, you'll need to either:
                <br />• Keep using the same Supabase project (recommended)
                <br />• Migrate to your own Supabase instance
                <br />• Refactor to use a different backend (requires
                significant code changes)
              </AlertDescription>
            </Alert>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
