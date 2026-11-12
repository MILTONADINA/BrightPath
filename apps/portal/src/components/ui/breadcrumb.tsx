/**
 * Breadcrumb Component
 * Migrated from Chakra UI to MUI
 */

import MuiBreadcrumbs from "@mui/material/Breadcrumbs";
import MuiLink from "@mui/material/Link";
import Typography from "@mui/material/Typography";
import Box from "@mui/material/Box";
import * as React from "react";
import type { SxProps, Theme } from "@mui/material/styles";

export interface BreadcrumbProps {
  children: React.ReactNode;
  className?: string;
  separator?: React.ReactNode;
  sx?: SxProps<Theme>;
}

export const Breadcrumb = ({ children, className, separator = "/", ...props }: BreadcrumbProps) => (
  <MuiBreadcrumbs separator={separator} className={className} {...props}>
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
  asChild,
  ...props 
}: { 
  children: React.ReactNode; 
  href?: string;
  className?: string;
  asChild?: boolean;
}) => {
  if (asChild && React.isValidElement(children)) {
    return children;
  }
  
  return (
    <MuiLink href={href} underline="hover" color="inherit" className={className} {...props}>
      {children}
    </MuiLink>
  );
};

export const BreadcrumbPage = ({ children, className, sx }: { children: React.ReactNode; className?: string; sx?: SxProps<Theme> }) => (
  <Typography color="text.primary" className={className} sx={sx}>
    {children}
  </Typography>
);

export const BreadcrumbCurrentLink = BreadcrumbPage;

export const BreadcrumbSeparator = ({ children, className, sx }: { children?: React.ReactNode; className?: string; sx?: SxProps<Theme> }) => (
  <Box component="span" className={className} sx={sx}>{children || "/"}</Box>
);
