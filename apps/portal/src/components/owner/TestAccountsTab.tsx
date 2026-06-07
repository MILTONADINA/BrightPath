import { useState } from "react";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import DeleteIcon from "@mui/icons-material/Delete";
import ErrorIcon from "@mui/icons-material/Error";
import RefreshIcon from "@mui/icons-material/Refresh";
import PlayCircle from "@mui/icons-material/PlayCircle";
import { Box } from "@mui/material";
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
        toast.success(`Created ${result.test_accounts.length} test accounts successfully!`);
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
      toast.info('Test data cleanup not yet implemented');
    } catch (error) {
      toast.error(`Cleanup failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setIsLoading(false);
    }
  };

  const getRoleBadgeColor = (role: string) => {
    const colors: Record<string, string> = {
      owner: '#a855f7',
      principal: '#3b82f6',
      admin: '#6366f1',
      finance: '#22c55e',
      exam_officer: '#eab308',
      teacher: '#f97316',
      parent: '#ec4899',
      student: '#6b7280',
    };
    return colors[role] || '#6b7280';
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Card>
        <CardHeader>
          <CardTitle>Production Readiness Test Accounts</CardTitle>
          <CardDescription>
            Generate and manage test data for comprehensive production testing
          </CardDescription>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          {/* Seed Controls */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Button
              onClick={() => runSeed('smoke')}
              disabled={isLoading}
              variant="outline"
            >
              {isLoading && seedMode === 'smoke' ? (
                <RefreshIcon sx={{ height: 16, width: 16, mr: 1, animation: 'spin 1s linear infinite' }} />
              ) : (
                <PlayCircle sx={{ height: 16, width: 16, mr: 1 }} />
              )}
              Smoke Seed (10 students)
            </Button>

            <Button
              onClick={() => runSeed('full')}
              disabled={isLoading}
              variant="default"
            >
              {isLoading && seedMode === 'full' ? (
                <RefreshIcon sx={{ height: 16, width: 16, mr: 1, animation: 'spin 1s linear infinite' }} />
              ) : (
                <PlayCircle sx={{ height: 16, width: 16, mr: 1 }} />
              )}
              Full Seed (200 students)
            </Button>

            <Button
              onClick={() => setClearConfirmation(true)}
              disabled={isLoading}
              variant="destructive"
              sx={{ ml: 'auto' }}
            >
              <DeleteIcon sx={{ height: 16, width: 16, mr: 1 }} />
              Clear Test Data
            </Button>
          </Box>

          {lastSeeded && (
            <Alert>
              <CheckCircleIcon sx={{ height: 16, width: 16 }} />
              <AlertDescription>
                Last seeded: {new Date(lastSeeded).toLocaleString()}
              </AlertDescription>
            </Alert>
          )}

          {/* Test Data Structure */}
          <Alert>
            <ErrorIcon sx={{ height: 16, width: 16 }} />
            <AlertDescription>
              <strong>Test Dataset Structure:</strong>
              <Box component="ul" sx={{ listStyleType: 'disc', listStylePosition: 'inside', mt: 1, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                <li>2 Organizations (Org A, Org B)</li>
                <li>4 Schools (A1, A2, B1, B2)</li>
                <li>{seedMode === 'smoke' ? '10' : '~200'} students per school</li>
                <li>8 staff roles per school (Principal, Admin, Finance, HOD, Teachers, etc.)</li>
                <li>6 parent accounts per school (with email + SMS OTP)</li>
                <li>2 spotlight student accounts per school</li>
                <li>1 Owner Console account</li>
              </Box>
            </AlertDescription>
          </Alert>

          {/* Accounts Table */}
          {testAccounts.length > 0 && (
            <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 2 }}>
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
                      <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.75rem' }}>
                        {account.school}
                      </TableCell>
                      <TableCell>
                        <Badge sx={{ bgcolor: getRoleBadgeColor(account.role), color: '#fff' }}>
                          {account.role}
                        </Badge>
                      </TableCell>
                      <TableCell>{account.name}</TableCell>
                      <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.75rem' }}>
                        {account.email}
                      </TableCell>
                      <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.75rem' }}>
                        {account.password}
                      </TableCell>
                      <TableCell>
                        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                          {account.totp_enabled && (
                            <Badge variant="outline" sx={{ fontSize: '0.75rem' }}>TOTP</Badge>
                          )}
                          {account.otp_channels?.map(ch => (
                            <Badge key={ch} variant="outline" sx={{ fontSize: '0.75rem' }}>
                              {ch.toUpperCase()}
                            </Badge>
                          ))}
                          {account.admission_number && (
                            <Badge variant="outline" sx={{ fontSize: '0.75rem' }}>
                              {account.admission_number}
                            </Badge>
                          )}
                        </Box>
                      </TableCell>
                      <TableCell>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => copyCredentials(account.email, account.password || '')}
                          aria-label={`Copy credentials for ${account.email}`}
                        >
                          <ContentCopyIcon sx={{ height: 16, width: 16 }} />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Box>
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
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: 2 }}>
              <Box>
                <Box sx={{ fontWeight: 500 }}>M-Pesa (Sandbox)</Box>
                <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  Payment integration for testing
                </Box>
              </Box>
              <Badge variant="outline">Check Settings</Badge>
            </Box>

            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: 2 }}>
              <Box>
                <Box sx={{ fontWeight: 500 }}>SMS (Africa's Talking)</Box>
                <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  SMS notifications for testing
                </Box>
              </Box>
              <Badge variant="outline">Check Settings</Badge>
            </Box>

            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: 2 }}>
              <Box>
                <Box sx={{ fontWeight: 500 }}>WhatsApp</Box>
                <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  WhatsApp messaging for testing
                </Box>
              </Box>
              <Badge variant="outline">Check Settings</Badge>
            </Box>

            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: 2 }}>
              <Box>
                <Box sx={{ fontWeight: 500 }}>Email (Resend)</Box>
                <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  Email notifications for testing
                </Box>
              </Box>
              <Badge variant="outline">Check Settings</Badge>
            </Box>
          </Box>
        </CardContent>
      </Card>

      <ConfirmationDialog
        open={clearConfirmation}
        onOpenChange={setClearConfirmation}
        title="Clear All Test Data"
        description="This will delete ALL test data. This action cannot be undone. Continue?"
        confirmText="Clear All Data"
        cancelText="Cancel"
        variant="destructive"
        onConfirm={clearTestData}
      />
    </Box>
  );
}
