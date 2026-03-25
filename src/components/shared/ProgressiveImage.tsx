import { useState, useEffect, ImgHTMLAttributes } from 'react';
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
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
            <Box
                sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: 'action.hover', color: 'text.secondary' }}
                className={className}
            >
                <Box sx={{ textAlign: 'center', p: 2 }}>
                    <Typography sx={{ fontSize: '0.875rem' }}>Failed to load image</Typography>
                </Box>
            </Box>
        );
    }

    return (
        <Box sx={{ position: 'relative' }}>
            <img
                {...props}
                src={imgSrc}
                alt={alt}
                className={className}
                style={{
                    transition: 'all 300ms',
                    filter: loading ? 'blur(4px)' : 'none',
                    transform: loading ? 'scale(1.05)' : 'scale(1)',
                }}
                loading="lazy"
            />
            {loading && (
                <Box sx={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Box sx={{  animation: 'spin 1s linear infinite' ,  height: '2rem', width: '2rem', border: 4, borderColor: 'primary.main', borderTopColor: 'transparent', borderRadius: '50%'  }} />
                </Box>
            )}
        </Box>
    );
}
