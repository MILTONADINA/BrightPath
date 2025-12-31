/**
 * Avatar Component
 * Migrated from Chakra UI to MUI
 */

import MuiAvatar from "@mui/material/Avatar";
import Badge from "@mui/material/Badge";
import * as React from "react";

interface AvatarProps extends React.HTMLAttributes<HTMLSpanElement> {
  children?: React.ReactNode;
  className?: string;
}

interface AvatarImageProps {
  src?: string;
  alt?: string;
}

interface AvatarFallbackProps extends React.HTMLAttributes<HTMLSpanElement> {
  children?: React.ReactNode;
  className?: string;
  delayMs?: number;
}

// Extract props from children
function extractAvatarProps(children: React.ReactNode): { src?: string; fallback?: React.ReactNode; alt?: string } {
  let src: string | undefined;
  let alt: string | undefined;
  let fallback: React.ReactNode;

  React.Children.forEach(children, (child) => {
    if (React.isValidElement(child)) {
      if (child.type === AvatarImage) {
        src = (child.props as AvatarImageProps).src;
        alt = (child.props as AvatarImageProps).alt;
      }
      if (child.type === AvatarFallback) {
        fallback = (child.props as AvatarFallbackProps).children;
      }
    }
  });

  return { src, fallback, alt };
}

// Helper to generate background color from a string
function stringToColor(string: string): string {
  let hash = 0;
  for (let i = 0; i < string.length; i++) {
    hash = string.charCodeAt(i) + ((hash << 5) - hash);
  }
  let color = '#';
  for (let i = 0; i < 3; i++) {
    const value = (hash >> (i * 8)) & 0xff;
    color += `00${value.toString(16)}`.slice(-2);
  }
  return color;
}

export function Avatar({ children, className, ...props }: AvatarProps) {
  const { src, fallback, alt } = extractAvatarProps(children);

  // Get initials or fallback text
  const fallbackText = typeof fallback === 'string' ? fallback : undefined;
  const sx = fallbackText ? { bgcolor: stringToColor(fallbackText) } : undefined;

  return (
    <MuiAvatar
      src={src}
      alt={alt}
      className={className}
      sx={sx}
      {...props}
    >
      {fallback}
    </MuiAvatar>
  );
}

export function AvatarImage({ src, alt }: AvatarImageProps) {
  // This component doesn't render directly - props are extracted by Avatar parent
  return null;
}

export function AvatarFallback({ children, className, delayMs, ...props }: AvatarFallbackProps) {
  // This component doesn't render directly - props are extracted by Avatar parent
  return null;
}

// Export AvatarBadge for compatibility
export { Badge as AvatarBadge };
