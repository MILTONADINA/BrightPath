import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import CircularProgress from "@mui/material/CircularProgress";
import { cn } from "@/lib/utils";

interface LoadingProps extends React.HTMLAttributes<HTMLDivElement> {
    size?: "sm" | "md" | "lg" | "xl";
    fullScreen?: boolean;
    text?: string;
}

export function Loading({
    size = "md",
    fullScreen = false,
    text,
    className,
    ...props
}: LoadingProps) {
    const sizeMap = {
        sm: 16,
        md: 32,
        lg: 48,
        xl: 64,
    };

    const content = (
        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 1.5 }} className={className} {...props}>
            <CircularProgress size={sizeMap[size]} sx={{  animation: 'spin 1s linear infinite' ,  color: 'primary.main'  }} />
            {text && <Typography sx={{  color: 'text.secondary', fontWeight: 500 ,  animation: 'pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite'  }}>{text}</Typography>}
        </Box>
    );

    if (fullScreen) {
        return (
            <Box sx={{ position: 'fixed', top: 0, right: 0, bottom: 0, left: 0, zIndex: 50, display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: 'rgba(var(--background), 0.8)', backdropFilter: 'blur(4px)' }}>
                {content}
            </Box>
        );
    }

    return content;
}
