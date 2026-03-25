import * as React from "react";
import { OTPInput, OTPInputContext } from "input-otp";
import MoreHorizIcon from "@mui/icons-material/MoreHoriz";
import { Box } from "@mui/material";

const InputOTP = React.forwardRef<React.ElementRef<typeof OTPInput>, React.ComponentPropsWithoutRef<typeof OTPInput>>(
  ({ className, containerClassName, ...props }, ref) => (
    <OTPInput
      ref={ref}
      containerClassName={containerClassName}
      className={className}
      {...props}
    />
  ),
);
InputOTP.displayName = "InputOTP";

const InputOTPGroup = React.forwardRef<React.ElementRef<"div">, React.ComponentPropsWithoutRef<"div">>(
  ({ className, ...props }, ref) => (
    <Box ref={ref} className={className} sx={{ display: "flex", alignItems: "center" }} {...props} />
  ),
);
InputOTPGroup.displayName = "InputOTPGroup";

const InputOTPSlot = React.forwardRef<
  React.ElementRef<"div">,
  React.ComponentPropsWithoutRef<"div"> & { index: number }
>(({ index, className, ...props }, ref) => {
  const inputOTPContext = React.useContext(OTPInputContext);
  const { char, hasFakeCaret, isActive } = inputOTPContext.slots[index];

  return (
    <Box
      ref={ref}
      className={className}
      sx={{
        position: "relative",
        display: "flex",
        height: { xs: 64, sm: 48 },
        width: { xs: 64, sm: 48 },
        minHeight: { xs: 64, sm: 48 },
        minWidth: { xs: 64, sm: 48 },
        alignItems: "center",
        justifyContent: "center",
        borderTop: 1,
        borderBottom: 1,
        borderRight: 1,
        borderColor: "divider",
        fontSize: { xs: "1.25rem", sm: "1rem" },
        transition: "all 0.15s",
        "&:first-of-type": {
          borderLeft: 1,
          borderColor: "divider",
          borderTopLeftRadius: 4,
          borderBottomLeftRadius: 4,
        },
        "&:last-of-type": {
          borderTopRightRadius: 4,
          borderBottomRightRadius: 4,
        },
        ...(isActive && {
          zIndex: 10,
          outline: "2px solid",
          outlineColor: "primary.main",
          outlineOffset: "-1px",
        }),
      }}
      {...props}
    >
      {char}
      {hasFakeCaret && (
        <Box
          sx={{
            pointerEvents: "none",
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Box
            sx={{
              height: { xs: 20, sm: 16 },
              width: "1px",
              bgcolor: "text.primary",
              animation: "caretBlink 1s step-end infinite",
              "@keyframes caretBlink": {
                "0%, 100%": { opacity: 1 },
                "50%": { opacity: 0 },
              },
            }}
          />
        </Box>
      )}
    </Box>
  );
});
InputOTPSlot.displayName = "InputOTPSlot";

const InputOTPSeparator = React.forwardRef<React.ElementRef<"div">, React.ComponentPropsWithoutRef<"div">>(
  ({ ...props }, ref) => (
    <div ref={ref} role="separator" {...props}>
      <MoreHorizIcon sx={{ height: { sm: 24 }, width: { sm: 24 } }} />
    </div>
  ),
);
InputOTPSeparator.displayName = "InputOTPSeparator";

export { InputOTP, InputOTPGroup, InputOTPSlot, InputOTPSeparator };
