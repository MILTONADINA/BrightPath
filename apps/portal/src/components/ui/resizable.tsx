import DragIndicatorIcon from "@mui/icons-material/DragIndicator";
import * as ResizablePrimitive from "react-resizable-panels";
import { Box } from "@mui/material";

const ResizablePanelGroup = ({ className, ...props }: React.ComponentProps<typeof ResizablePrimitive.PanelGroup>) => (
  <Box sx={{ display: "flex", height: "100%", width: "100%" }}>
    <ResizablePrimitive.PanelGroup
      className={className}
      {...props}
    />
  </Box>
);

const ResizablePanel = ResizablePrimitive.Panel;

const ResizableHandle = ({
  withHandle,
  className,
  ...props
}: React.ComponentProps<typeof ResizablePrimitive.PanelResizeHandle> & {
  withHandle?: boolean;
}) => (
  <Box
    component={ResizablePrimitive.PanelResizeHandle}
    className={className}
    sx={{
      position: "relative",
      display: "flex",
      width: 1,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "var(--border, #e0e0e0)",
    }}
    {...props}
  >
    {withHandle && (
      <Box
        sx={{
          zIndex: 10,
          display: "flex",
          height: 16,
          width: 12,
          alignItems: "center",
          justifyContent: "center",
          borderRadius: 0.5,
          border: 1,
          borderColor: "divider",
          bgcolor: "background.paper",
        }}
      >
        <DragIndicatorIcon sx={{ height: 10, width: 10 }} />
      </Box>
    )}
  </Box>
);

export { ResizablePanelGroup, ResizablePanel, ResizableHandle };
