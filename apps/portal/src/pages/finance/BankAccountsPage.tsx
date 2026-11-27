import { useState } from "react";
import AccountBalanceIcon from "@mui/icons-material/AccountBalance";
import AddIcon from "@mui/icons-material/Add";
import Alert from "@mui/material/Alert";
import AlertTitle from "@mui/material/AlertTitle";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import CircularProgress from "@mui/material/CircularProgress";
import Paper from "@mui/material/Paper";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import { format } from "date-fns";
import { ConnectBankAccountDialog } from "@/components/finance/ConnectBankAccountDialog";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { useBankAccounts } from "@/hooks/useBankAccounts";

function maskedAccountNumber(value: string): string {
  return value ? "•••• " + value.slice(-4) : "Not provided";
}

function formattedCreatedAt(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Unavailable" : format(date, "MMM d, yyyy");
}

/**
 * Authoritative bank-account directory. BrightPath does not yet ingest a bank
 * feed, so this screen deliberately exposes no balance, transaction, or sync
 * claims. Those capabilities return only after a real provider contract exists.
 */
export default function BankAccountsPage() {
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const { data: accounts, isLoading, error, refetch } = useBankAccounts();

  if (isLoading) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", minHeight: 400, alignItems: "center" }}>
        <CircularProgress size={32} />
      </Box>
    );
  }

  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load bank accounts"
        message="Please try again or contact support."
        retry={() => void refetch()}
      />
    );
  }

  const rows = accounts ?? [];
  const addButton = (
    <Button variant="contained" startIcon={<AddIcon />} onClick={() => setAddDialogOpen(true)}>
      Add bank account
    </Button>
  );

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
      <PageHeader
        title="Bank Accounts"
        description="Manage verified payment-destination details"
        actions={addButton}
      />

      <Alert severity="info">
        <AlertTitle>Manual account directory</AlertTitle>
        Automated bank feeds, balances, and transaction history are not currently available.
        Record payments through BrightPath&apos;s supported payment workflows and verify bank-transfer
        references against the institution&apos;s bank statement.
      </Alert>

      <Paper variant="outlined">
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, p: 2.5 }}>
          <AccountBalanceIcon color="primary" />
          <Box>
            <Typography variant="h6">Configured accounts</Typography>
            <Typography variant="body2" color="text.secondary">
              {rows.length} {rows.length === 1 ? "account" : "accounts"}
            </Typography>
          </Box>
        </Box>

        {rows.length > 0 ? (
          <TableContainer>
            <Table aria-label="Configured bank accounts">
              <TableHead>
                <TableRow>
                  <TableCell>Account name</TableCell>
                  <TableCell>Bank</TableCell>
                  <TableCell>Account number</TableCell>
                  <TableCell>Currency</TableCell>
                  <TableCell>Purpose</TableCell>
                  <TableCell>Added</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((account) => (
                  <TableRow key={account.id}>
                    <TableCell sx={{ fontWeight: 600 }}>{account.account_name}</TableCell>
                    <TableCell>{account.bank_name}</TableCell>
                    <TableCell sx={{ fontFamily: "monospace" }}>
                      {maskedAccountNumber(account.account_number)}
                    </TableCell>
                    <TableCell>{account.currency || "Not set"}</TableCell>
                    <TableCell>
                      {account.is_primary ? (
                        <Chip label="Primary" size="small" color="primary" />
                      ) : (
                        "Additional"
                      )}
                    </TableCell>
                    <TableCell>{formattedCreatedAt(account.created_at)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        ) : (
          <Box sx={{ px: 3, py: 6, textAlign: "center", borderTop: 1, borderColor: "divider" }}>
            <AccountBalanceIcon sx={{ fontSize: 48, color: "text.disabled", mb: 1 }} />
            <Typography variant="h6">No bank accounts configured</Typography>
            <Typography color="text.secondary" sx={{ mt: 0.5, mb: 2 }}>
              Add the account details that payers should use for bank transfers.
            </Typography>
            {addButton}
          </Box>
        )}
      </Paper>

      <ConnectBankAccountDialog open={addDialogOpen} onOpenChange={setAddDialogOpen} />
    </Box>
  );
}
