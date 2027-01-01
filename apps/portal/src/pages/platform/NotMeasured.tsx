import Box from "@mui/material/Box";

/** J056: a figure nothing stores is stated as such with its reason, never estimated. */
export function NotMeasured({ reason }: { reason: string }) {
  return (
    <>
      <Box sx={{ fontSize: '1.125rem', fontWeight: 700 }}>Not measured</Box>
      <Box sx={{ color: 'text.secondary', fontSize: '0.875rem' }}>{reason}</Box>
    </>
  );
}
