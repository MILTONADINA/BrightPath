import * as React from "react";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import MoreHorizIcon from "@mui/icons-material/MoreHoriz";
import { Box } from "@mui/material";

import { ButtonProps } from "@/components/ui/button";

const Pagination = ({ className, ...props }: React.ComponentProps<"nav">) => (
  <Box
    component="nav"
    role="navigation"
    aria-label="pagination"
    className={className}
    sx={{ mx: "auto", display: "flex", width: "100%", justifyContent: "center" }}
    {...props}
  />
);
Pagination.displayName = "Pagination";

const PaginationContent = React.forwardRef<HTMLUListElement, React.ComponentProps<"ul">>(
  ({ className, ...props }, ref) => (
    <Box
      component="ul"
      ref={ref}
      className={className}
      sx={{ display: "flex", flexDirection: "row", alignItems: "center", gap: 0.5, listStyle: "none", m: 0, p: 0 }}
      {...props}
    />
  ),
);
PaginationContent.displayName = "PaginationContent";

const PaginationItem = React.forwardRef<HTMLLIElement, React.ComponentProps<"li">>(({ className, ...props }, ref) => (
  <Box component="li" ref={ref} className={className} {...props} />
));
PaginationItem.displayName = "PaginationItem";

type PaginationLinkProps = {
  isActive?: boolean;
} & Pick<ButtonProps, "size"> &
  React.ComponentProps<"a">;

const PaginationLink = ({ className, isActive, size: _size = "icon", ...props }: PaginationLinkProps) => (
  <Box
    component="a"
    aria-current={isActive ? "page" : undefined}
    className={className}
    sx={{
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      height: 36,
      minWidth: 36,
      borderRadius: 1,
      px: 1,
      fontSize: "0.875rem",
      cursor: "pointer",
      textDecoration: "none",
      color: "text.primary",
      ...(isActive
        ? { border: 1, borderColor: "divider", bgcolor: "background.paper" }
        : { "&:hover": { bgcolor: "action.hover" } }),
    }}
    {...props}
  />
);
PaginationLink.displayName = "PaginationLink";

const PaginationPrevious = ({ className, ...props }: React.ComponentProps<typeof PaginationLink>) => (
  <PaginationLink
    aria-label="Go to previous page"
    size="default"
    className={className}
    sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, pl: 1.25 }}
    {...props}
  >
    <ChevronLeftIcon sx={{ height: 16, width: 16 }} />
    <span>Previous</span>
  </PaginationLink>
);
PaginationPrevious.displayName = "PaginationPrevious";

const PaginationNext = ({ className, ...props }: React.ComponentProps<typeof PaginationLink>) => (
  <PaginationLink
    aria-label="Go to next page"
    size="default"
    className={className}
    sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, pr: 1.25 }}
    {...props}
  >
    <span>Next</span>
    <ChevronRightIcon sx={{ height: 16, width: 16 }} />
  </PaginationLink>
);
PaginationNext.displayName = "PaginationNext";

const PaginationEllipsis = ({ className, ...props }: React.ComponentProps<"span">) => (
  <Box
    component="span"
    aria-hidden
    className={className}
    sx={{ display: "flex", height: 36, width: 36, alignItems: "center", justifyContent: "center" }}
    {...props}
  >
    <MoreHorizIcon sx={{ height: 16, width: 16 }} />
    <Box
      component="span"
      sx={{
        position: "absolute",
        width: 1,
        height: 1,
        p: 0,
        m: -1,
        overflow: "hidden",
        clip: "rect(0, 0, 0, 0)",
        whiteSpace: "nowrap",
        borderWidth: 0,
      }}
    >
      More pages
    </Box>
  </Box>
);
PaginationEllipsis.displayName = "PaginationEllipsis";

export {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
};
