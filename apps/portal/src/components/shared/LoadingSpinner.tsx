import React from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import CircularProgress from "@mui/material/CircularProgress";
import type { SxProps, Theme } from "@mui/material/styles";

interface LoadingSpinnerProps {
  size?: "sm" | "md" | "lg";
  text?: string;
  className?: string;
  fullScreen?: boolean;
  sx?: SxProps<Theme>;
}

export const LoadingSpinner = React.memo(function LoadingSpinner({ size = "md", text, className, fullScreen, sx }: LoadingSpinnerProps) {
  const sizeMap = {
    sm: 20,
    md: 40,
    lg: 56,
  };

  const loadingText = text || "Loading...";

  return (
    <Box
      sx={[
        {
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 2.5,
          ...(fullScreen && {
            position: 'fixed',
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
            bgcolor: 'background.default',
            backdropFilter: 'blur(4px)',
            zIndex: 50,
          }),
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
      className={className}
      role="status"
      aria-live="polite"
      aria-label={loadingText}
    >
      <CircularProgress
        size={sizeMap[size]}
        sx={{ animation: 'spin 1s linear infinite' ,  color: 'primary.main' }}
        aria-hidden="true"
      />
      {text && (
        <Typography sx={{ fontSize: { xs: '1.25rem', sm: '1rem' }, color: 'text.secondary' }} aria-hidden="false">
          {text}
        </Typography>
      )}
      {!text && <Box component="span" sx={{ position: 'absolute', width: '1px', height: '1px', p: '-1px', m: '-1px', overflow: 'hidden', clip: 'rect(0,0,0,0)', whiteSpace: 'nowrap', borderWidth: 0 }}>{loadingText}</Box>}
    </Box>
  );
});
