import Alert from "@mui/material/Alert";
import AlertTitle from "@mui/material/AlertTitle";
import Box from "@mui/material/Box";
import Snackbar from "@mui/material/Snackbar";
import { useToast } from "@/hooks/useToast";
import { TOAST_DURATION } from "@/lib/constants/toast-config";

export function Toaster() {
  const { toasts, dismiss } = useToast();

  return (
    <>
      {toasts.map(function ({ id, title, description, action, variant, open }) {
        return (
          <Snackbar
            key={id}
            open={open !== false}
            autoHideDuration={TOAST_DURATION}
            anchorOrigin={{ vertical: "top", horizontal: "right" }}
            onClose={(_event, reason) => {
              if (reason !== "clickaway") dismiss(id);
            }}
          >
            <Alert
              severity={variant === "destructive" ? "error" : "success"}
              variant="filled"
              role="alert"
              onClose={() => dismiss(id)}
              action={action}
              sx={{ minWidth: { xs: 280, sm: 360 }, alignItems: "flex-start" }}
            >
              {title && <AlertTitle>{title}</AlertTitle>}
              {description && <Box>{description}</Box>}
            </Alert>
          </Snackbar>
        );
      })}
    </>
  );
}
