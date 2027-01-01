import Box from "@mui/material/Box";
import Button from "@mui/material/Button";

/** Back and forward over a keyset list; the cursors passed so far are kept. */
export function Pager({
  label,
  cursors,
  next,
  onChange,
}: {
  label: string;
  cursors: Array<string | null>;
  next: string | null;
  onChange: (cursors: Array<string | null>) => void;
}) {
  return (
    <Box sx={{ display: "flex", gap: 2 }}>
      <Button disabled={cursors.length <= 1} onClick={() => onChange(cursors.slice(0, -1))}>
        {`Earlier ${label}`}
      </Button>
      <Button disabled={!next} onClick={() => next && onChange([...cursors, next])}>
        {`More ${label}`}
      </Button>
    </Box>
  );
}
