import { useState, useEffect, ImgHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

interface ProgressiveImageProps extends Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'> {
    src: string;
    placeholderSrc?: string;
    alt: string;
    className?: string;
}

export function ProgressiveImage({
    src,
    placeholderSrc,
    alt,
    className,
    ...props
}: ProgressiveImageProps) {
    const [imgSrc, setImgSrc] = useState(placeholderSrc || src);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);

    useEffect(() => {
        const img = new Image();

        img.onload = () => {
            setImgSrc(src);
            setLoading(false);
        };

        img.onerror = () => {
            setError(true);
            setLoading(false);
        };

        img.src = src;

        return () => {
            img.onload = null;
            img.onerror = null;
        };
    }, [src]);

    if (error) {
        return (
            <div
                className={cn(
                    'flex items-center justify-center bg-muted text-muted-foreground',
                    className
                )}
            >
                <div className="text-center p-4">
                    <p className="text-sm">Failed to load image</p>
                </div>
            </div>
        );
    }

    return (
        <div className="relative">
            <img
                {...props}
                src={imgSrc}
                alt={alt}
                className={cn(
                    'transition-all duration-300',
                    loading && 'blur-sm scale-105',
                    !loading && 'blur-0 scale-100',
                    className
                )}
                loading="lazy"
            />
            {loading && (
                <div className="absolute inset-0 flex items-center justify-center">
                    <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" />
                </div>
            )}
        </div>
    );
}
