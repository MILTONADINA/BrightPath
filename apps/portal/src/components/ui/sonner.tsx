/* eslint-disable react-refresh/only-export-components */
import { Toaster as Sonner, toast } from "sonner";
import { useTheme } from "@/components/theme-provider";
import { TOAST_PLACEMENT, TOAST_DURATION } from "@/lib/constants/toast-config";

type ToasterProps = React.ComponentProps<typeof Sonner>;

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = "system" } = useTheme();

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      position={TOAST_PLACEMENT}
      toastOptions={{
        duration: TOAST_DURATION,
        style: {
          background: "var(--mui-palette-background-paper, #fff)",
          color: "var(--mui-palette-text-primary, #000)",
          border: "1px solid var(--mui-palette-divider, #e0e0e0)",
          boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
        },
      }}
      {...props}
    />
  );
};

export { Toaster, toast };
