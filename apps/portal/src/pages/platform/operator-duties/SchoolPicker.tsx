import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";
import Alert from "@mui/material/Alert";
import { fetchSchools } from "./operator-duties-api";
import { useKeysetList } from "./useKeysetList";

export function SchoolPicker({ value, onPick }: { value: string; onPick: (id: string) => void }) {
  const list = useKeysetList(fetchSchools);
  return (
    <Box sx={{ display: "flex", gap: 2, alignItems: "center", flexWrap: "wrap" }}>
      {list.failure && <Alert severity="error">{list.failure}</Alert>}
      <TextField
        select
        size="small"
        label="School"
        value={value}
        onChange={(event) => onPick(event.target.value)}
        sx={{ minWidth: 280 }}
      >
        {list.rows.map((school) => (
          <MenuItem key={school.organization_id} value={school.organization_id}>
            {school.school_name} ({school.tenant_name})
          </MenuItem>
        ))}
      </TextField>
      {list.hasMore && (
        <Button onClick={() => void list.more()} disabled={list.busy}>
          More schools
        </Button>
      )}
    </Box>
  );
}
