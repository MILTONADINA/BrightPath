import { cn } from "@/lib/utils";
import CircularProgress from "@mui/material/CircularProgress";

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
    const sizeClasses = {
        sm: "h-4 w-4",
        md: "h-8 w-8",
        lg: "h-12 w-12",
        xl: "h-16 w-16"
    };

    const content = (
        <div className={cn("flex flex-col items-center justify-center gap-3", className)} {...props}>
            <CircularProgress className={cn("animate-spin text-primary", sizeClasses[size])} />
            {text && <p className="text-muted-foreground font-medium animate-pulse">{text}</p>}
        </div>
    );

    if (fullScreen) {
        return (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm">
                {content}
            </div>
        );
    }

    return content;
}
