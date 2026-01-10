import { useState } from "react";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import DeleteIcon from "@mui/icons-material/Delete";
import ErrorIcon from "@mui/icons-material/Error";
import RefreshIcon from "@mui/icons-material/Refresh";
import PlayCircle from "@mui/icons-material/PlayCircle";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { invokeEdgeFunction } from "@/lib/services/edgeFunctionService";
import { toast } from "sonner";
import { TestAccount, SeedResult } from "@/types/common";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";

export function TestAccountsTab() {
  const [testAccounts, setTestAccounts] = useState<TestAccount[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [seedMode, setSeedMode] = useState<'full' | 'smoke'>('smoke');
  const [lastSeeded, setLastSeeded] = useState<string | null>(null);
  const [clearConfirmation, setClearConfirmation] = useState(false);

  const runSeed = async (mode: 'full' | 'smoke') => {
    setIsLoading(true);
    setSeedMode(mode);

    toast.info(`Starting ${mode} seed... This may take 1-2 minutes.`);

    try {
      const data = await invokeEdgeFunction<SeedResult>('seed-production-test-data', { mode });

      const result: SeedResult = data;
      if (result.success && result.test_accounts) {
        setTestAccounts(result.test_accounts as TestAccount[]);
        setLastSeeded(new Date().toISOString());
        toast.success(`✅ Created ${result.test_accounts.length} test accounts successfully!`);
      } else {
        throw new Error(result.error || 'Seed failed');
      }
    } catch (error) {
      import('@/lib/production-logger').then(({ prodConsole }) => {
        prodConsole.error('Seed error:', error);
      });
      toast.error(`Seed failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setIsLoading(false);
    }
  };

  const copyCredentials = (email: string, password: string) => {
    const text = `Email: ${email}\nPassword: ${password}`;
    navigator.clipboard.writeText(text);
    toast.success('Credentials copied to clipboard');
  };

  const clearTestData = async () => {
    setIsLoading(true);
    try {
      // This would call a cleanup edge function
      toast.info('Test data cleanup not yet implemented');
    } catch (error) {
      toast.error(`Cleanup failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setIsLoading(false);
    }
  };

  const getRoleBadgeColor = (role: string) => {
    const colors: Record<string, string> = {
      owner: 'bg-purple-500',
      principal: 'bg-blue-500',
      admin: 'bg-indigo-500',
      finance: 'bg-green-500',
      exam_officer: 'bg-yellow-500',
      teacher: 'bg-orange-500',
      parent: 'bg-pink-500',
      student: 'bg-gray-500',
    };
    return colors[role] || 'bg-gray-500';
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Production Readiness Test Accounts</CardTitle>
          <CardDescription>
            Generate and manage test data for comprehensive production testing
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Seed Controls */}
          <div className="flex items-center gap-4">
            <Button
              onClick={() => runSeed('smoke')}
              disabled={isLoading}
              variant="outline"
            >
              {isLoading && seedMode === 'smoke' ? (
                <RefreshIcon className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <PlayCircle className="h-4 w-4 mr-2" />
              )}
              Smoke Seed (10 students)
            </Button>

            <Button
              onClick={() => runSeed('full')}
              disabled={isLoading}
              variant="default"
            >
              {isLoading && seedMode === 'full' ? (
                <RefreshIcon className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <PlayCircle className="h-4 w-4 mr-2" />
              )}
              Full Seed (200 students)
            </Button>

            <Button
              onClick={() => setClearConfirmation(true)}
              disabled={isLoading}
              variant="destructive"
              className="ml-auto"
            >
              <DeleteIcon className="h-4 w-4 mr-2" />
              Clear Test Data
            </Button>
          </div>

          {lastSeeded && (
            <Alert>
              <CheckCircleIcon className="h-4 w-4" />
              <AlertDescription>
                Last seeded: {new Date(lastSeeded).toLocaleString()}
              </AlertDescription>
            </Alert>
          )}

          {/* Test Data Structure */}
          <Alert>
            <ErrorIcon className="h-4 w-4" />
            <AlertDescription>
              <strong>Test Dataset Structure:</strong>
              <ul className="list-disc list-inside mt-2 space-y-1">
                <li>2 Organizations (Org A, Org B)</li>
                <li>4 Schools (A1, A2, B1, B2)</li>
                <li>{seedMode === 'smoke' ? '10' : '~200'} students per school</li>
                <li>8 staff roles per school (Principal, Admin, Finance, HOD, Teachers, etc.)</li>
                <li>6 parent accounts per school (with email + SMS OTP)</li>
                <li>2 spotlight student accounts per school</li>
                <li>1 Owner Console account</li>
              </ul>
            </AlertDescription>
          </Alert>

          {/* Accounts Table */}
          {testAccounts.length > 0 && (
            <div className="border rounded-lg">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>School</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Password</TableHead>
                    <TableHead>Features</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {testAccounts.map((account) => (
                    <TableRow key={account.email}>
                      <TableCell className="font-mono text-xs">
                        {account.school}
                      </TableCell>
                      <TableCell>
                        <Badge className={getRoleBadgeColor(account.role)}>
                          {account.role}
                        </Badge>
                      </TableCell>
                      <TableCell>{account.name}</TableCell>
                      <TableCell className="font-mono text-xs">
                        {account.email}
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {account.password}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {account.totp_enabled && (
                            <Badge variant="outline" className="text-xs">TOTP</Badge>
                          )}
                          {account.otp_channels?.map(ch => (
                            <Badge key={ch} variant="outline" className="text-xs">
                              {ch.toUpperCase()}
                            </Badge>
                          ))}
                          {account.admission_number && (
                            <Badge variant="outline" className="text-xs">
                              {account.admission_number}
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => copyCredentials(account.email, account.password || '')}
                        >
                          <ContentCopyIcon className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          {testAccounts.length === 0 && !isLoading && (
            <Alert>
              <AlertDescription>
                No test accounts loaded. Run a seed to generate test data.
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {/* Integration Status */}
      <Card>
        <CardHeader>
          <CardTitle>Integration Status</CardTitle>
          <CardDescription>
            Check which integrations are configured for testing
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            <div className="flex items-center justify-between p-3 border rounded-lg">
              <div>
                <div className="font-medium">M-Pesa (Sandbox)</div>
                <div className="text-sm text-muted-foreground">
                  Payment integration for testing
                </div>
              </div>
              <Badge variant="outline">Check Settings</Badge>
            </div>

            <div className="flex items-center justify-between p-3 border rounded-lg">
              <div>
                <div className="font-medium">SMS (Africa's Talking)</div>
                <div className="text-sm text-muted-foreground">
                  SMS notifications for testing
                </div>
              </div>
              <Badge variant="outline">Check Settings</Badge>
            </div>

            <div className="flex items-center justify-between p-3 border rounded-lg">
              <div>
                <div className="font-medium">WhatsApp</div>
                <div className="text-sm text-muted-foreground">
                  WhatsApp messaging for testing
                </div>
              </div>
              <Badge variant="outline">Check Settings</Badge>
            </div>

            <div className="flex items-center justify-between p-3 border rounded-lg">
              <div>
                <div className="font-medium">Email (Resend)</div>
                <div className="text-sm text-muted-foreground">
                  Email notifications for testing
                </div>
              </div>
              <Badge variant="outline">Check Settings</Badge>
            </div>
          </div>
        </CardContent>
      </Card>

      <ConfirmationDialog
        open={clearConfirmation}
        onOpenChange={setClearConfirmation}
        title="Clear All Test Data"
        description="⚠️ This will delete ALL test data. This action cannot be undone. Continue?"
        confirmText="Clear All Data"
        cancelText="Cancel"
        variant="destructive"
        onConfirm={clearTestData}
      />
    </div>
  );
}
