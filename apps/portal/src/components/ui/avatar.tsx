import MuiAvatar, { AvatarProps as MuiAvatarProps } from "@mui/material/Avatar";
import Box from "@mui/material/Box";
import type { SxProps, Theme } from "@mui/material/styles";
import * as React from "react";

// ── Helpers ───────────────────────────────────────────────────────────────────

function stringToColor(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  let color = "#";
  for (let i = 0; i < 3; i++) {
    const value = (hash >> (i * 8)) & 0xff;
    color += `00${value.toString(16)}`.slice(-2);
  }
  return color;
}

// ── Context ───────────────────────────────────────────────────────────────────
// Allows Avatar → AvatarImage/AvatarFallback to share state

interface AvatarContextType {
  src?: string;
  alt?: string;
  imgError: boolean;
  onImgError: () => void;
}

const AvatarContext = React.createContext<AvatarContextType>({
  imgError: false,
  onImgError: () => {},
});

// ── Avatar (root) ─────────────────────────────────────────────────────────────

export interface AvatarProps extends Omit<MuiAvatarProps, "src" | "alt" | "ref"> {
  children?: React.ReactNode;
  className?: string;
}

export const Avatar = React.forwardRef<HTMLDivElement, AvatarProps>(
  ({ children, className, sx, ...props }, ref) => {
    const [imgError, setImgError] = React.useState(false);

    // Extract src/alt from AvatarImage child and fallback content from AvatarFallback
    let src: string | undefined;
    let alt: string | undefined;
    let fallbackContent: React.ReactNode;
    let fallbackSx: SxProps<Theme> | undefined;

    React.Children.forEach(children, (child) => {
      if (!React.isValidElement(child)) return;
      if (child.type === AvatarImage) {
        const p = child.props as AvatarImageProps;
        src = p.src;
        alt = p.alt;
      }
      if (child.type === AvatarFallback) {
        fallbackContent = (child.props as AvatarFallbackProps).children;
        fallbackSx = (child.props as AvatarFallbackProps).sx;
      }
    });

    const fallbackText =
      typeof fallbackContent === "string" ? fallbackContent : undefined;
    const bgColor = fallbackText ? stringToColor(fallbackText) : undefined;

    return (
      <AvatarContext.Provider
        value={{ src, alt, imgError, onImgError: () => setImgError(true) }}
      >
        <MuiAvatar
          ref={ref}
          src={imgError ? undefined : src}
          alt={alt}
          className={className}
          sx={bgColor ? { bgcolor: bgColor, ...sx } : sx}
          {...props}
        >
          {(imgError || !src) &&
            (fallbackSx ? (
              <Box component="span" sx={fallbackSx}>
                {fallbackContent}
              </Box>
            ) : (
              fallbackContent
            ))}
        </MuiAvatar>
      </AvatarContext.Provider>
    );
  }
);

Avatar.displayName = "Avatar";

// ── AvatarImage ───────────────────────────────────────────────────────────────
// Declarative — the Avatar parent reads its props; does not render DOM itself.

export interface AvatarImageProps {
  src?: string;
  alt?: string;
  className?: string;
  onLoadingStatusChange?: (status: "loading" | "loaded" | "error") => void;
}

export const AvatarImage: React.FC<AvatarImageProps> = () => null;
AvatarImage.displayName = "AvatarImage";

// ── AvatarFallback ────────────────────────────────────────────────────────────
// Declarative — Avatar parent reads its children as fallback content.

export interface AvatarFallbackProps {
  children?: React.ReactNode;
  className?: string;
  delayMs?: number;
  /** Applied to a span wrapping the fallback content (e.g. initials font size). */
  sx?: SxProps<Theme>;
}

export const AvatarFallback: React.FC<AvatarFallbackProps> = () => null;
AvatarFallback.displayName = "AvatarFallback";
