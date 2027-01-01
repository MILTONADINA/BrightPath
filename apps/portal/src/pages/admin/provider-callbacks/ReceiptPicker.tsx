/**
 * Feature 55: the acting school's receipts, newest first, one server page at a
 * time. A receipt is picked here; no id is typed. The parent remounts this per
 * school, so a page of another school's list is never shown.
 */
import { useCallback, useEffect, useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import List from "@mui/material/List";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemText from "@mui/material/ListItemText";
import Typography from "@mui/material/Typography";
import { FailureAlert } from "./FailureAlert";
import {
  classifyCallbackFailure,
  fetchReceiptPage,
  type CallbackFailure,
  type ReceiptSummary,
} from "./provider-callbacks-api";

export interface ReceiptPickerProps {
  school: string;
  selectedId: string | null;
  disabled: boolean;
  onPick: (id: string) => void;
}

export function ReceiptPicker({ school, selectedId, disabled, onPick }: ReceiptPickerProps) {
  const [items, setItems] = useState<ReceiptSummary[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [failure, setFailure] = useState<CallbackFailure | null>(null);

  const load = useCallback(
    async (cursor: string | null) => {
      setLoading(true);
      setFailure(null);
      try {
        const page = await fetchReceiptPage(school, cursor);
        setItems((prior) => (cursor ? [...prior, ...page.items] : page.items));
        setNext(page.next_cursor);
      } catch (error) {
        setFailure(classifyCallbackFailure(error));
      } finally {
        setLoading(false);
      }
    },
    [school],
  );

  useEffect(() => {
    if (!disabled) void load(null);
  }, [load, disabled]);

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 1, alignItems: "flex-start" }}>
      {failure && <FailureAlert failure={failure} />}
      {!loading && !failure && !disabled && items.length === 0 && (
        <Typography data-state="empty" color="text.secondary">
          No provider callback receipts at this school.
        </Typography>
      )}
      <List aria-label="Receipts" sx={{ width: "100%" }}>
        {items.map((item) => (
          <ListItemButton
            key={item.id}
            selected={item.id === selectedId}
            disabled={disabled}
            onClick={() => onPick(item.id)}
          >
            <ListItemText
              primary={`${item.provider_operation}: ${item.state}`}
              secondary={`${new Date(item.received_at).toLocaleString()} (${item.environment})`}
            />
          </ListItemButton>
        ))}
      </List>
      {loading && (
        <Box role="status" aria-busy="true" sx={{ display: "flex", gap: 1, alignItems: "center" }}>
          <CircularProgress size={20} />
          <Typography>Loading receipts…</Typography>
        </Box>
      )}
      {(next || failure) && (
        <Button onClick={() => void load(next)} disabled={disabled || loading}>
          {failure ? "Try again" : "Load more"}
        </Button>
      )}
    </Box>
  );
}
