import { useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import type { OfflineOperationOption } from "./offlineBoundariesApi";

interface Props {
  operations: OfflineOperationOption[];
  busy: boolean;
  onPublish: (operationId: string) => void;
}

/** Publish one operation chosen from the closed list; nothing is typed. */
export function PublishForm({ operations, busy, onPublish }: Props) {
  const [selected, setSelected] = useState("");
  const chosen = operations.find((o) => o.catalogue_operation_id === selected);
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 1, alignItems: "flex-start" }}>
      <TextField
        select
        label="Operation"
        value={selected}
        onChange={(event) => setSelected(event.target.value)}
        sx={{ minWidth: 280 }}
      >
        {operations.map((operation) => (
          <MenuItem key={operation.catalogue_operation_id} value={operation.catalogue_operation_id}>
            {operation.label}
          </MenuItem>
        ))}
      </TextField>
      {chosen && (
        <Typography color="text.secondary">
          Retention: {chosen.retention_rule}. Removal: {chosen.purge_rule}.
        </Typography>
      )}
      <Button
        variant="contained"
        sx={{ minHeight: 48 }}
        disabled={!chosen || busy}
        onClick={() => chosen && onPublish(chosen.catalogue_operation_id)}
      >
        Publish
      </Button>
    </Box>
  );
}
