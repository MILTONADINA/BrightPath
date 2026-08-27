import * as React from "react";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import { DayPicker } from "react-day-picker";
import { Box, type SxProps, type Theme } from "@mui/material";

export type CalendarProps = React.ComponentProps<typeof DayPicker> & {
  sx?: SxProps<Theme>;
};

function Calendar({ className, classNames, showOutsideDays = true, sx, ...props }: CalendarProps) {
  return (
    <Box
      className={className}
      sx={[
        {
          p: { xs: 1.5, sm: 1.5 },
          pointerEvents: "auto",
          "& .rdp": {
          // Months container
          "& .rdp-months": {
            display: "flex",
            flexDirection: { xs: "column", sm: "row" },
            gap: { xs: 2, sm: 0 },
            "& > :not(:first-of-type)": {
              ml: { sm: 2 },
            },
          },
          // Individual month
          "& .rdp-month": {
            display: "flex",
            flexDirection: "column",
            gap: { xs: 1.5, sm: 2 },
          },
          // Caption / header
          "& .rdp-caption": {
            display: "flex",
            justifyContent: "center",
            pt: 0.5,
            position: "relative",
            alignItems: "center",
          },
          "& .rdp-caption_label": {
            fontSize: { xs: "1rem", sm: "0.875rem" },
            fontWeight: 500,
          },
          // Nav buttons
          "& .rdp-nav": {
            display: "flex",
            alignItems: "center",
            gap: 0.5,
          },
          "& .rdp-nav_button": {
            height: { xs: 36, sm: 28 },
            width: { xs: 36, sm: 28 },
            background: "transparent",
            border: "1px solid",
            borderColor: "divider",
            borderRadius: 1,
            p: 0,
            opacity: 0.5,
            cursor: "pointer",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            "&:hover": { opacity: 1 },
          },
          "& .rdp-nav_button_previous": {
            position: "absolute",
            left: 4,
          },
          "& .rdp-nav_button_next": {
            position: "absolute",
            right: 4,
          },
          // Table
          "& .rdp-table": {
            width: "100%",
            borderCollapse: "collapse",
          },
          "& .rdp-head_row": {
            display: "flex",
          },
          "& .rdp-head_cell": {
            color: "text.secondary",
            borderRadius: 1,
            width: { xs: 40, sm: 36 },
            fontWeight: 400,
            fontSize: { xs: "0.875rem", sm: "0.8rem" },
            textAlign: "center",
          },
          "& .rdp-row": {
            display: "flex",
            width: "100%",
            mt: 1,
          },
          "& .rdp-cell": {
            height: { xs: 40, sm: 36 },
            width: { xs: 40, sm: 36 },
            textAlign: "center",
            fontSize: "0.875rem",
            p: 0,
            position: "relative",
            "&:focus-within": {
              position: "relative",
              zIndex: 20,
            },
          },
          // Day buttons
          "& .rdp-day": {
            height: { xs: 40, sm: 36 },
            width: { xs: 40, sm: 36 },
            p: 0,
            fontWeight: 400,
            border: "none",
            background: "transparent",
            borderRadius: 1,
            cursor: "pointer",
            "&:hover": {
              bgcolor: "action.hover",
            },
            '&[aria-selected="true"]': {
              opacity: 1,
            },
          },
          "& .rdp-day_selected": {
            bgcolor: "primary.main",
            color: "primary.contrastText",
            "&:hover": {
              bgcolor: "primary.dark",
            },
            "&:focus": {
              bgcolor: "primary.main",
            },
          },
          "& .rdp-day_today": {
            bgcolor: "action.selected",
            fontWeight: 600,
          },
          "& .rdp-day_outside": {
            color: "text.disabled",
            opacity: 0.5,
            '&[aria-selected="true"]': {
              opacity: 0.3,
            },
          },
          "& .rdp-day_disabled": {
            color: "text.disabled",
            opacity: 0.5,
          },
          "& .rdp-day_hidden": {
            visibility: "hidden",
          },
          "& .rdp-day_range_middle": {
            '&[aria-selected="true"]': {
              bgcolor: "action.selected",
            },
          },
          },
        },
        ...(Array.isArray(sx) ? sx : sx ? [sx] : []),
      ]}
    >
      <DayPicker
        showOutsideDays={showOutsideDays}
        classNames={classNames}
        components={{
          IconLeft: () => <ChevronLeftIcon sx={{ height: { xs: 20, sm: 16 }, width: { xs: 20, sm: 16 } }} />,
          IconRight: () => <ChevronRightIcon sx={{ height: { xs: 20, sm: 16 }, width: { xs: 20, sm: 16 } }} />,
        }}
        {...props}
      />
    </Box>
  );
}
Calendar.displayName = "Calendar";

export { Calendar };
