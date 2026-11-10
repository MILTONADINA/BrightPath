/**
 * Breadcrumb Component
 * Migrated from Chakra UI to MUI
 */

import MuiBreadcrumbs from "@mui/material/Breadcrumbs";
import MuiLink from "@mui/material/Link";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import type { SxProps, Theme } from "@mui/material/styles";
import * as React from "react";

export interface BreadcrumbProps {
  children: React.ReactNode;
  className?: string;
  separator?: React.ReactNode;
  sx?: SxProps<Theme>;
}

export const Breadcrumb = ({ children, className, separator = "/", sx, ...props }: BreadcrumbProps) => (
  <MuiBreadcrumbs separator={separator} className={className} sx={sx} {...props}>
    {children}
  </MuiBreadcrumbs>
);

export const BreadcrumbList = Breadcrumb;

export const BreadcrumbItem = ({ children, className }: { children: React.ReactNode; className?: string }) => (
  <span className={className}>{children}</span>
);

export const BreadcrumbLink = ({ 
  children, 
  href, 
  className,
  sx,
  asChild,
  ...props 
}: { 
  children: React.ReactNode; 
  href?: string;
  className?: string;
  asChild?: boolean;
  sx?: SxProps<Theme>;
}) => {
  if (asChild && React.isValidElement(children)) {
    return children;
  }
  
  return (
    <MuiLink href={href} underline="hover" color="inherit" className={className} sx={sx} {...props}>
      {children}
    </MuiLink>
  );
};

export const BreadcrumbPage = ({
  children,
  className,
  sx,
}: {
  children: React.ReactNode;
  className?: string;
  sx?: SxProps<Theme>;
}) => (
  <Typography color="text.primary" className={className} sx={sx}>
    {children}
  </Typography>
);

export const BreadcrumbCurrentLink = BreadcrumbPage;

export const BreadcrumbSeparator = ({ children, className, sx }: { children?: React.ReactNode; className?: string; sx?: SxProps<Theme> }) => (
  <Box component="span" className={className} sx={sx}>{children || "/"}</Box>
);
