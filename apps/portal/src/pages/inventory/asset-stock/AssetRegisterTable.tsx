import Link from "@mui/material/Link";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import { Link as RouterLink } from "react-router-dom";
import type { RegisterRow } from "@/lib/api/assetStockModel";
import { StateChip, UnknownValuation } from "./AssetStockStates";

/**
 * Asset register rows. Purchase money is shown per row with its own currency;
 * there is deliberately no total row (no sum across currencies, INV-MONEY-002).
 * Valuation is "Unknown - policy missing" until an approved policy applies.
 */
export function AssetRegisterTable({ rows }: { rows: RegisterRow[] }) {
  return (
    <TableContainer>
      <Table size="small" aria-label="Asset register">
        <TableHead>
          <TableRow>
            <TableCell scope="col">Asset code</TableCell>
            <TableCell scope="col">Name</TableCell>
            <TableCell scope="col">Class</TableCell>
            <TableCell scope="col">State</TableCell>
            <TableCell scope="col" align="right">
              Purchase price
            </TableCell>
            <TableCell scope="col">Valuation</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.id} hover>
              <TableCell>
                <Link component={RouterLink} to={`/admin/inventory/assets/${row.id}`}>
                  {row.asset_code}
                </Link>
              </TableCell>
              <TableCell>{row.asset_name}</TableCell>
              <TableCell>{row.class_code ? row.class_code.replace(/_/g, " ") : "Unclassified"}</TableCell>
              <TableCell>
                <StateChip state={row.state} />
              </TableCell>
              <TableCell align="right">
                {row.purchase.amount && row.purchase.currency ? (
                  <span>
                    {row.purchase.amount} {row.purchase.currency}
                  </span>
                ) : (
                  <Typography component="span" color="text.secondary">
                    Unknown
                  </Typography>
                )}
              </TableCell>
              <TableCell>
                {row.valuation_status === "CLASS_NOT_ENABLED" ? (
                  <Typography component="span" variant="body2" color="text.secondary">
                    Class not enabled
                  </Typography>
                ) : (
                  <UnknownValuation />
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
