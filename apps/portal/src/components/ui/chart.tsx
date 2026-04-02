import * as React from "react";
import * as RechartsPrimitive from "recharts";

import { prodConsole } from "@/lib/production-logger";
import { Box } from "@mui/material";

// Format: { THEME_NAME: CSS_SELECTOR }
const THEMES = { light: "", dark: ".dark" } as const;

export type ChartConfig = {
  [k in string]: {
    label?: React.ReactNode;
    icon?: React.ComponentType;
  } & ({ color?: string; theme?: never } | { color?: never; theme: Record<keyof typeof THEMES, string> });
};

type ChartContextProps = {
  config: ChartConfig;
};

const ChartContext = React.createContext<ChartContextProps | null>(null);

function useChart() {
  const context = React.useContext(ChartContext);

  if (!context) {
    throw new Error("useChart must be used within a <ChartContainer />");
  }

  return context;
}

const ChartContainer = React.forwardRef<
  HTMLDivElement,
  React.ComponentProps<"div"> & {
    config: ChartConfig;
    children: React.ComponentProps<typeof RechartsPrimitive.ResponsiveContainer>["children"];
  }
>(({ id, className, children, config, ...props }, ref) => {
  const uniqueId = React.useId();
  const chartId = `chart-${id || uniqueId.replace(/:/g, "")}`;

  return (
    <ChartContext.Provider value={{ config }}>
      <Box
        data-chart={chartId}
        ref={ref}
        className={className}
        sx={{
          display: "flex",
          aspectRatio: "16/9",
          justifyContent: "center",
          fontSize: "0.75rem",
          "& .recharts-cartesian-axis-tick text": { fill: "text.secondary" },
          "& .recharts-cartesian-grid line": { stroke: "divider" },
          "& .recharts-curve.recharts-tooltip-cursor": { stroke: "divider" },
          "& .recharts-dot": { stroke: "transparent" },
          "& .recharts-layer": { outline: "none" },
          "& .recharts-polar-grid line": { stroke: "divider" },
          "& .recharts-radial-bar-background-sector": { fill: "action.hover" },
          "& .recharts-rectangle.recharts-tooltip-cursor": { fill: "action.hover" },
          "& .recharts-reference-line line": { stroke: "divider" },
          "& .recharts-sector": { stroke: "transparent", outline: "none" },
          "& .recharts-surface": { outline: "none" },
        }}
        {...props}
      >
        <ChartStyle id={chartId} config={config} />
        <RechartsPrimitive.ResponsiveContainer>{children}</RechartsPrimitive.ResponsiveContainer>
      </Box>
    </ChartContext.Provider>
  );
});
ChartContainer.displayName = "Chart";

const ChartStyle = ({ id: _id, config }: { id: string; config: ChartConfig }) => {
  const colorConfig = Object.entries(config).filter(([_, config]) => config.theme || config.color);

  // Inject theme colors via CSS variables
  React.useEffect(() => {
    if (!colorConfig.length) {
      return;
    }
    const root = document.documentElement;

    // Validate color format - only allow safe CSS color values
    const isSafeColor = (color: string): boolean => {
      // Allow: hsl(), rgb(), hex colors, CSS color keywords
      const safeColorPattern = /^(hsl|rgb|#)[\w\s(),./%-]+$|^(transparent|currentColor|inherit)$/i;
      return safeColorPattern.test(color);
    };

    Object.entries(THEMES).forEach(([theme, prefix]) => {
      colorConfig.forEach(([key, itemConfig]) => {
        const color = itemConfig.theme?.[theme as keyof typeof itemConfig.theme] || itemConfig.color;
        if (color && typeof color === 'string') {
          // Sanitize color value - reject unsafe formats
          if (!isSafeColor(color)) {
            if (import.meta.env.DEV) {
              prodConsole.warn(`Unsafe color value rejected for ${key}:`, color);
            }
            return;
          }
          root.style.setProperty(`--color-${prefix}${key}`, color);
        }
      });
    });

    return () => {
      Object.entries(THEMES).forEach(([, prefix]) => {
        colorConfig.forEach(([key]) => {
          root.style.removeProperty(`--color-${prefix}${key}`);
        });
      });
    };
  }, [colorConfig]);

  return null;
};

const ChartTooltip = RechartsPrimitive.Tooltip;

const ChartTooltipContent = React.forwardRef<
  HTMLDivElement,
  React.ComponentProps<typeof RechartsPrimitive.Tooltip> &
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
                key={item.dataKey}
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
                          }}
                          style={{ // radix primitive
                            "--color-bg": indicatorColor,
                            "--color-border": indicatorColor,
                          } as React.CSSProperties}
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

const ChartLegend = RechartsPrimitive.Legend;

const ChartLegendContent = React.forwardRef<
  HTMLDivElement,
  React.ComponentProps<"div"> &
    Pick<RechartsPrimitive.LegendProps, "payload" | "verticalAlign"> & {
      hideIcon?: boolean;
      nameKey?: string;
    }
>(({ className, hideIcon = false, payload, verticalAlign = "bottom", nameKey }, ref) => {
  const { config } = useChart();

  if (!payload?.length) {
    return null;
  }

  return (
    <Box
      ref={ref}
      className={className}
      sx={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 2,
        ...(verticalAlign === "top" ? { pb: 1.5 } : { pt: 1.5 }),
      }}
    >
      {payload.map((item) => {
        const key = `${nameKey || item.dataKey || "value"}`;
        const itemConfig = getPayloadConfigFromPayload(config, item, key);

        return (
          <Box
            key={item.value}
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 0.75,
              "& > svg": { height: 12, width: 12, color: "text.secondary" },
            }}
          >
            {itemConfig?.icon && !hideIcon ? (
              <itemConfig.icon />
            ) : (
              <Box
                sx={{
                  height: 8,
                  width: 8,
                  flexShrink: 0,
                  borderRadius: "2px",
                  bgcolor: item.color,
                }}
              />
            )}
            {itemConfig?.label}
          </Box>
        );
      })}
    </Box>
  );
});
ChartLegendContent.displayName = "ChartLegend";

// Helper to extract item config from a payload.
function getPayloadConfigFromPayload(config: ChartConfig, payload: unknown, key: string) {
  if (typeof payload !== "object" || payload === null) {
    return undefined;
  }

  const payloadPayload =
    "payload" in payload && typeof payload.payload === "object" && payload.payload !== null
      ? payload.payload
      : undefined;

  let configLabelKey: string = key;

  if (key in payload && typeof payload[key as keyof typeof payload] === "string") {
    configLabelKey = payload[key as keyof typeof payload] as string;
  } else if (
    payloadPayload &&
    key in payloadPayload &&
    typeof payloadPayload[key as keyof typeof payloadPayload] === "string"
  ) {
    configLabelKey = payloadPayload[key as keyof typeof payloadPayload] as string;
  }

  return configLabelKey in config ? config[configLabelKey] : config[key as keyof typeof config];
}

export { ChartContainer, ChartTooltip, ChartTooltipContent, ChartLegend, ChartLegendContent, ChartStyle };
