import * as React from "react";
import { Drawer as DrawerPrimitive } from "vaul";
import { Box, Typography } from "@mui/material";

const Drawer = ({ shouldScaleBackground = true, ...props }: React.ComponentProps<typeof DrawerPrimitive.Root>) => (
  <DrawerPrimitive.Root shouldScaleBackground={shouldScaleBackground} {...props} />
);
Drawer.displayName = "Drawer";

const DrawerTrigger = DrawerPrimitive.Trigger;

const DrawerPortal = DrawerPrimitive.Portal;

const DrawerClose = DrawerPrimitive.Close;

const DrawerOverlay = React.forwardRef<
  React.ElementRef<typeof DrawerPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof DrawerPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <DrawerPrimitive.Overlay
    ref={ref}
    className={className}
    style={{ // radix primitive
      position: "fixed",
      inset: 0,
      zIndex: 50,
      backgroundColor: "rgba(0, 0, 0, 0.5)",
    }}
    {...props}
  />
));
DrawerOverlay.displayName = DrawerPrimitive.Overlay.displayName;

const DrawerContent = React.forwardRef<
  React.ElementRef<typeof DrawerPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof DrawerPrimitive.Content>
>(({ className, children, ...props }, ref) => (
  <DrawerPortal>
    <DrawerOverlay />
    <DrawerPrimitive.Content
      ref={ref}
      className={className}
      style={{ // radix primitive
        position: "fixed",
        insetInline: 0,
        bottom: 0,
        zIndex: 50,
        marginTop: 96,
        display: "flex",
        height: "auto",
        flexDirection: "column",
        borderTopLeftRadius: 10,
        borderTopRightRadius: 10,
        border: "1px solid var(--border, #e0e0e0)",
        backgroundColor: "var(--background, #fff)",
      }}
      {...props}
    >
      <Box sx={{ mx: "auto", mt: 2, height: 6, width: 100, borderRadius: 3, bgcolor: "grey.300" }} />
      {children}
    </DrawerPrimitive.Content>
  </DrawerPortal>
));
DrawerContent.displayName = "DrawerContent";

const DrawerHeader = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <Box
    className={className}
    sx={{
      display: "grid",
      gap: 0.75,
      p: 2,
      textAlign: { xs: "center", sm: "left" },
    }}
    {...(props as React.ComponentProps<typeof Box>)}
  />
);
DrawerHeader.displayName = "DrawerHeader";

const DrawerFooter = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <Box
    className={className}
    sx={{
      mt: "auto",
      display: "flex",
      flexDirection: "column",
      gap: 1,
      p: 2,
    }}
    {...(props as React.ComponentProps<typeof Box>)}
  />
);
DrawerFooter.displayName = "DrawerFooter";

const DrawerTitle = React.forwardRef<
  React.ElementRef<typeof DrawerPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof DrawerPrimitive.Title>
>(({ className, ...props }, ref) => (
  <DrawerPrimitive.Title ref={ref} className={className} {...props}>
    <Typography variant="h6" component="span" sx={{ fontWeight: 600, lineHeight: 1, letterSpacing: "-0.025em" }}>
      {props.children}
    </Typography>
  </DrawerPrimitive.Title>
));
DrawerTitle.displayName = DrawerPrimitive.Title.displayName;

const DrawerDescription = React.forwardRef<
  React.ElementRef<typeof DrawerPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof DrawerPrimitive.Description>
>(({ className, ...props }, ref) => (
  <DrawerPrimitive.Description ref={ref} className={className} {...props}>
    <Typography variant="body2" component="span" color="text.secondary">
      {props.children}
    </Typography>
  </DrawerPrimitive.Description>
));
DrawerDescription.displayName = DrawerPrimitive.Description.displayName;

export {
  Drawer,
  DrawerPortal,
  DrawerOverlay,
  DrawerTrigger,
  DrawerClose,
  DrawerContent,
  DrawerHeader,
  DrawerFooter,
  DrawerTitle,
  DrawerDescription,
};
