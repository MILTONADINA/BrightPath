import * as React from "react";
import * as RechartsPrimitive from "recharts";
import { Box } from "@mui/material";
import { useChart, getPayloadConfigFromPayload } from "./chart";

export const ChartTooltipContent = React.forwardRef<
  HTMLDivElement,
  React.ComponentProps<typeof RechartsPrimitive.Tooltip> &
    Partial<Pick<RechartsPrimitive.TooltipContentProps, "payload" | "label">> &
    React.ComponentProps<"div"> & {
      hideLabel?: boolean;
      hideIndicator?: boolean;
      indicator?: "line" | "dot" | "dashed";
      nameKey?: string;
      labelKey?: string;
    }
>(
  (
    {
      active,
      payload,
      className,
      indicator = "dot",
      hideLabel = false,
      hideIndicator = false,
      label,
      labelFormatter,
      labelClassName,
      formatter,
      color,
      nameKey,
      labelKey,
    },
    ref,
  ) => {
    const { config } = useChart();

    const tooltipLabel = React.useMemo(() => {
      if (hideLabel || !payload?.length) {
        return null;
      }

      const [item] = payload;
      const key = `${labelKey || item.dataKey || item.name || "value"}`;
      const itemConfig = getPayloadConfigFromPayload(config, item, key);
      const value =
        !labelKey && typeof label === "string"
          ? config[label as keyof typeof config]?.label || label
          : itemConfig?.label;

      if (labelFormatter) {
        return (
          <Box className={labelClassName} sx={{ fontWeight: 500 }}>
            {labelFormatter(value, payload)}
          </Box>
        );
      }

      if (!value) {
        return null;
      }

      return (
        <Box className={labelClassName} sx={{ fontWeight: 500 }}>
          {value}
        </Box>
      );
    }, [label, labelFormatter, payload, hideLabel, labelClassName, config, labelKey]);

    if (!active || !payload?.length) {
      return null;
    }

    const nestLabel = payload.length === 1 && indicator !== "dot";

    return (
      <Box
        ref={ref}
        className={className}
        sx={{
          display: "grid",
          minWidth: 128,
          alignItems: "start",
          gap: 0.75,
          borderRadius: 1,
          border: 1,
          borderColor: "divider",
          bgcolor: "background.paper",
          px: 1.25,
          py: 0.75,
          fontSize: "0.75rem",
          boxShadow: 6,
        }}
      >
        {!nestLabel ? tooltipLabel : null}
        <Box sx={{ display: "grid", gap: 0.75 }}>
          {payload.map((item, index) => {
            const key = `${nameKey || item.name || item.dataKey || "value"}`;
            const itemConfig = getPayloadConfigFromPayload(config, item, key);
            const indicatorColor = color || item.payload.fill || item.color;

            return (
              <Box
                key={typeof item.dataKey === "function" ? index : (item.dataKey ?? index)}
                sx={{
                  display: "flex",
                  width: "100%",
                  flexWrap: "wrap",
                  alignItems: indicator === "dot" ? "center" : "stretch",
                  gap: 1,
                  "& > svg": { height: 10, width: 10, color: "text.secondary" },
                }}
              >
                {formatter && item?.value !== undefined && item.name ? (
                  formatter(item.value, item.name, item, index, item.payload)
                ) : (
                  <>
                    {itemConfig?.icon ? (
                      <itemConfig.icon />
                    ) : (
                      !hideIndicator && (
                        <Box
                          sx={{
                            flexShrink: 0,
                            borderRadius: "2px",
                            borderColor: "var(--color-border)",
                            bgcolor: indicator === "dashed" ? "transparent" : "var(--color-bg)",
                            ...(indicator === "dot" && { height: 10, width: 10 }),
                            ...(indicator === "line" && { width: 4 }),
                            ...(indicator === "dashed" && {
                              width: 0,
                              borderWidth: "1.5px",
                              borderStyle: "dashed",
                              bgcolor: "transparent",
                              ...(nestLabel && { my: 0.25 }),
                            }),
                            "--color-bg": indicatorColor,
                            "--color-border": indicatorColor,
                          }}
                        />
                      )
                    )}
                    <Box
                      sx={{
                        display: "flex",
                        flex: 1,
                        justifyContent: "space-between",
                        lineHeight: 1,
                        alignItems: nestLabel ? "flex-end" : "center",
                      }}
                    >
                      <Box sx={{ display: "grid", gap: 0.75 }}>
                        {nestLabel ? tooltipLabel : null}
                        <Box component="span" sx={{ color: "text.secondary" }}>
                          {itemConfig?.label || item.name}
                        </Box>
                      </Box>
                      {item.value && (
                        <Box
                          component="span"
                          sx={{
                            fontFamily: "monospace",
                            fontWeight: 500,
                            color: "text.primary",
                            fontVariantNumeric: "tabular-nums",
                          }}
                        >
                          {item.value.toLocaleString()}
                        </Box>
                      )}
                    </Box>
                  </>
                )}
              </Box>
            );
          })}
        </Box>
      </Box>
    );
  },
);
ChartTooltipContent.displayName = "ChartTooltip";
