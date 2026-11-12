import type { FormEvent } from "react";
import Button from "@mui/material/Button";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import { AUDIT_TEXT_MAX, type DurableAuditFilters } from "./durableAuditApi";

interface Props {
  draft: DurableAuditFilters;
  validationMessage: string | null;
  disabled: boolean;
  onChange: (next: DurableAuditFilters) => void;
  onSubmit: () => void;
  onReset: () => void;
}

/** Date range, operation and principal filters, plus explicit scope inputs. */
export function DurableAuditFiltersForm({
  draft,
  validationMessage,
  disabled,
  onChange,
  onSubmit,
  onReset,
}: Props) {
  const set = (key: keyof DurableAuditFilters) => (value: string) =>
    onChange({ ...draft, [key]: value });

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit();
  };

  return (
    <form onSubmit={handleSubmit} aria-label="Audit search filters" noValidate>
      <Box
        sx={{
          display: "grid",
          gap: 2,
          mb: 2,
          gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)", md: "repeat(4, 1fr)" },
        }}
      >
        <Box>
          <TextField
            fullWidth
            type="date"
            label="From"
            value={draft.fromDate}
            onChange={(e) => set("fromDate")(e.target.value)}
            slotProps={{ inputLabel: { shrink: true } }}
          />
        </Box>
        <Box>
          <TextField
            fullWidth
            type="date"
            label="To"
            value={draft.toDate}
            onChange={(e) => set("toDate")(e.target.value)}
            slotProps={{ inputLabel: { shrink: true } }}
          />
        </Box>
        <Box>
          <TextField
            fullWidth
            label="Operation"
            helperText="Catalogue operation id"
            value={draft.operationId}
            onChange={(e) => set("operationId")(e.target.value)}
            slotProps={{ htmlInput: { maxLength: AUDIT_TEXT_MAX } }}
          />
        </Box>
        <Box>
          <TextField
            fullWidth
            label="Principal"
            helperText="Principal id"
            value={draft.principalId}
            onChange={(e) => set("principalId")(e.target.value)}
            slotProps={{ htmlInput: { maxLength: AUDIT_TEXT_MAX } }}
          />
        </Box>
        <Box sx={{ gridColumn: { md: "span 2" } }}>
          <TextField
            fullWidth
            label="School id (optional)"
            helperText="Needed when you administer more than one school"
            value={draft.organizationId}
            onChange={(e) => set("organizationId")(e.target.value.trim())}
          />
        </Box>
        <Box sx={{ gridColumn: { md: "span 2" } }}>
          <TextField
            fullWidth
            label="Tenant id (platform operators only)"
            helperText="Ignored for school administrators"
            value={draft.tenantId}
            onChange={(e) => set("tenantId")(e.target.value.trim())}
          />
        </Box>
      </Box>
      {validationMessage && (
        <Alert severity="warning" role="alert" sx={{ mb: 2 }}>
          {validationMessage}
        </Alert>
      )}
      <Stack direction="row" spacing={1}>
        <Button type="submit" variant="contained" sx={{ minHeight: 48, minWidth: 48 }} disabled={disabled}>
          Search
        </Button>
        <Button type="button" variant="text" sx={{ minHeight: 48, minWidth: 48 }} onClick={onReset}>
          Clear filters
        </Button>
      </Stack>
    </form>
  );
}
