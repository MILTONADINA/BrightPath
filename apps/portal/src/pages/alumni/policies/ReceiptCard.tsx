import type { ReactNode } from 'react';
import { Card, CardActions, CardContent, Typography } from '@mui/material';
import type { PolicyReceipt } from './policy-api';

export function ReceiptCard({ row, title, detail, actions }: {
  row: PolicyReceipt; title: string; detail: string; actions?: ReactNode;
}) {
  return (
    <Card variant="outlined">
      <CardContent>
        <Typography variant="subtitle1">{title}</Typography>
        <Typography variant="body2">{detail}</Typography>
        <Typography variant="body2" color="text.secondary">
          {row.reason}, {new Date(row.createdAt).toLocaleString()}
        </Typography>
      </CardContent>
      {actions && <CardActions>{actions}</CardActions>}
    </Card>
  );
}
