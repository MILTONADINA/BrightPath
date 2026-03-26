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
import { Box } from "@mui/material";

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
        return <CheckCircleIcon sx={{ height: 20, width: 20, color: 'success.main' }} />;
      case "warning":
        return <WarningIcon sx={{ height: 20, width: 20, color: 'warning.main' }} />;
      case "fail":
        return <CancelIcon sx={{ height: 20, width: 20, color: 'error.main' }} />;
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
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Card>
        <CardHeader>
          <CardTitle>Deployment Readiness Testing</CardTitle>
          <CardDescription>
            Run comprehensive checks to verify your application is ready for
            production deployment
          </CardDescription>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: { sm: 'row' }, gap: { sm: 2 } }}>
            <Button
              onClick={runTests}
              disabled={isRunning}
              sx={{ width: { sm: 'auto' }, minHeight: { sm: '44px' }, fontSize: { sm: '0.875rem' } }}
            >
              {isRunning ? (
                <>
                  <CircularProgress sx={{ mr: { sm: 1 }, height: { sm: 16 }, width: { sm: 16 }, animation: 'spin 1s linear infinite' }} />
                  Running Tests...
                </>
              ) : (
                <>
                  <PlayArrowIcon sx={{ mr: { sm: 1 }, height: { sm: 16 }, width: { sm: 16 } }} />
                  Run Deployment Tests
                </>
              )}
            </Button>

            {results.length > 0 && (
              <Button
                onClick={downloadReport}
                variant="outline"
                sx={{ width: { sm: 'auto' }, minHeight: { sm: '44px' }, fontSize: { sm: '0.875rem' } }}
              >
                <DownloadIcon sx={{ mr: { sm: 1 }, height: { sm: 16 }, width: { sm: 16 } }} />
                Download Report
              </Button>
            )}
          </Box>

          {score !== null && (
            <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1 } }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Box component="span" sx={{ fontSize: { sm: '0.875rem' }, fontWeight: 500 }}>
                  Deployment Readiness Score
                </Box>
                <Box component="span" sx={{ fontSize: { md: '1.5rem' }, fontWeight: 700 }}>
                  {score}%
                </Box>
              </Box>
              <Progress value={score} sx={{ height: { sm: 8 } }} />

              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: { sm: 1.5 }, pt: { sm: 1 } }}>
                <Box sx={{ textAlign: 'center' }}>
                  <Box sx={{ fontSize: { md: '1.5rem' }, fontWeight: 700, color: 'success.main' }}>
                    {passedCount}
                  </Box>
                  <Box sx={{ fontSize: { sm: '0.75rem' }, color: 'text.secondary' }}>
                    Passed
                  </Box>
                </Box>
                <Box sx={{ textAlign: 'center' }}>
                  <Box sx={{ fontSize: { md: '1.5rem' }, fontWeight: 700, color: 'warning.main' }}>
                    {warningCount}
                  </Box>
                  <Box sx={{ fontSize: { sm: '0.75rem' }, color: 'text.secondary' }}>
                    Warnings
                  </Box>
                </Box>
                <Box sx={{ textAlign: 'center' }}>
                  <Box sx={{ fontSize: { md: '1.5rem' }, fontWeight: 700, color: 'error.main' }}>
                    {failedCount}
                  </Box>
                  <Box sx={{ fontSize: { sm: '0.75rem' }, color: 'text.secondary' }}>
                    Failed
                  </Box>
                </Box>
              </Box>
            </Box>
          )}

          {failedCount === 0 && results.length > 0 && (
            <Alert>
              <CheckCircleIcon sx={{ height: 16, width: 16 }} />
              <AlertDescription>
                {warningCount === 0
                  ? "✅ Your application is ready for production deployment!"
                  : "⚠️ Your application is ready with some warnings. Review them before deploying."}
              </AlertDescription>
            </Alert>
          )}

          {failedCount > 0 && (
            <Alert variant="destructive">
              <CancelIcon sx={{ height: 16, width: 16 }} />
              <AlertDescription>
                ❌ {failedCount} critical issue(s) must be resolved before
                deployment
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {results.length > 0 && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600 }}>Test Results</Box>

          {results.map((result) => (
            <Card key={result.category}>
              <CardHeader sx={{ pb: 1.5 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                    {getStatusIcon(result.status)}
                    <CardTitle sx={{ fontSize: '1rem' }}>
                      {result.category}
                    </CardTitle>
                  </Box>
                  {getStatusBadge(result.status)}
                </Box>
              </CardHeader>
              <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  {result.message}
                </Box>

                {!!result.details && (
                  <details sx={{ fontSize: '0.75rem' }}>
                    <summary sx={{ cursor: 'pointer', color: 'text.secondary' }}>
                      View details
                    </summary>
                    <Box component="pre" sx={{ mt: 1, borderRadius: 1, bgcolor: 'grey.100', p: 1, overflowX: 'auto' }}>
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
                    </Box>
                  </details>
                )}
              </CardContent>
            </Card>
          ))}
        </Box>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Deployment Options</CardTitle>
          <CardDescription>
            This application can be deployed to various platforms
          </CardDescription>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            <div>
              <Box component="h4" sx={{ fontWeight: 500, mb: 0.5 }}>
                Current Platform (Recommended)
              </Box>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                Deployed with Supabase backend - Fully configured and ready
              </Box>
            </div>

            <div>
              <Box component="h4" sx={{ fontWeight: 500, mb: 0.5 }}>
                Alternative Deployment Options
              </Box>
              <Box component="ul" sx={{ fontSize: '0.875rem', color: 'text.secondary', display: 'flex', flexDirection: 'column', gap: 0.5, listStyleType: 'disc', listStylePosition: 'inside' }}>
                <li>Vercel - Connect GitHub repo and deploy</li>
                <li>Netlify - Connect GitHub repo and deploy</li>
                <li>AWS Amplify - Connect GitHub repo and deploy</li>
                <li>
                  Self-hosted - Clone repo, build, and host on your own
                  infrastructure
                </li>
              </Box>
            </div>

            <Alert>
              <AlertDescription sx={{ fontSize: '0.75rem' }}>
                <strong>Note:</strong> This app uses Supabase for backend
                services. To deploy elsewhere, you'll need to either:
                <br />• Keep using the same Supabase project (recommended)
                <br />• Migrate to your own Supabase instance
                <br />• Refactor to use a different backend (requires
                significant code changes)
              </AlertDescription>
            </Alert>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
