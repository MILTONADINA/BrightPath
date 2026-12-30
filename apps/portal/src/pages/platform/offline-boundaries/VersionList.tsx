import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import BlockIcon from "@mui/icons-material/Block";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemText from "@mui/material/ListItemText";
import Typography from "@mui/material/Typography";
import type { OfflineOperationOption, OfflineVersion } from "./offlineBoundariesApi";

interface Props {
  versions: OfflineVersion[];
  operations: OfflineOperationOption[];
  onWithdraw: (version: OfflineVersion) => void;
}

const when = (value: string) => new Date(value).toLocaleString();

export function VersionList({ versions, operations, onWithdraw }: Props) {
  if (versions.length === 0) return <Typography>No versions published.</Typography>;
  return (
    <List aria-label="Offline versions">
      {versions.map((version) => {
        const published = version.state === "PUBLISHED";
        const name =
          operations.find((o) => o.catalogue_operation_id === version.catalogue_operation_id)?.label ??
          version.catalogue_operation_id;
        return (
          <ListItem key={version.id} divider disableGutters sx={{ flexWrap: "wrap", gap: 2 }}>
            <ListItemText
              primary={name}
              secondary={
                version.effective_to
                  ? `From ${when(version.effective_from)} to ${when(version.effective_to)}`
                  : `From ${when(version.effective_from)}`
              }
            />
            <Box sx={{ display: "flex", gap: 2, alignItems: "center" }}>
              <Chip
                icon={published ? <CheckCircleIcon /> : <BlockIcon />}
                label={published ? "Published" : "Withdrawn"}
                variant="outlined"
              />
              {published && (
                <Button color="error" sx={{ minHeight: 48 }} onClick={() => onWithdraw(version)}>
                  Withdraw
                </Button>
              )}
            </Box>
          </ListItem>
        );
      })}
    </List>
  );
}
