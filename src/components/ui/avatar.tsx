/**
 * Avatar Component
 * Compatible with Chakra UI v2
 * Blueprint Compliance: Chakra UI (Line 47)
 * 
 * Note: Chakra UI v2 uses a single Avatar component with src and name props.
 * This wrapper provides Radix-like API (Avatar > AvatarImage + AvatarFallback)
 * for compatibility with existing code.
 */

import { Avatar as ChakraAvatar, AvatarBadge } from "@chakra-ui/react";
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
function extractAvatarProps(children: React.ReactNode): { src?: string; fallback?: React.ReactNode } {
    let src: string | undefined;
    let fallback: React.ReactNode;

    React.Children.forEach(children, (child) => {
        if (React.isValidElement(child)) {
            if (child.type === AvatarImage) {
                src = (child.props as AvatarImageProps).src;
            }
            if (child.type === AvatarFallback) {
                fallback = (child.props as AvatarFallbackProps).children;
            }
        }
    });

    return { src, fallback };
}

export function Avatar({ children, className, ...props }: AvatarProps) {
    const { src, fallback } = extractAvatarProps(children);

    // Convert fallback to name if it's a string (for Chakra's built-in fallback)
    const name = typeof fallback === 'string' ? fallback : undefined;

    return (
        <ChakraAvatar
            src={src}
            name={name}
            size="md"
            className={className}
            {...props}
        >
            {/* If fallback is not a string, render it as custom content */}
            {typeof fallback !== 'string' && fallback}
        </ChakraAvatar>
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
