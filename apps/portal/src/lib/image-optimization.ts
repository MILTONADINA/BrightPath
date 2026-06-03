/**
// DIRECT FETCH: Blob conversion from data URL — native fetch required, not an API call.
 * Image Optimization Utilities
 * Provides helpers for lazy loading, responsive images, and modern formats
 */

interface ImageOptimizationOptions {
  src: string;
  alt: string;
  width?: number;
  height?: number;
  priority?: boolean;
  sizes?: string;
  quality?: number;
}

/**
 * Generate optimized image props for use with <img> tag
 */
export function getOptimizedImageProps({
  src,
  alt,
  width,
  height,
  priority = false,
  sizes,
  _quality = 85,
}: ImageOptimizationOptions) {
  return {
    src,
    alt,
    width,
    height,
    loading: priority ? 'eager' : 'lazy' as 'eager' | 'lazy',
    decoding: 'async' as const,
    sizes,
    style: {
      maxWidth: '100%',
      height: 'auto',
    },
  };
}

/**
 * Check if WebP is supported
 */
export async function isWebPSupported(): Promise<boolean> {
  if (typeof window === 'undefined') return false;

  if (!window.createImageBitmap) return false;

  const webpData = 'data:image/webp;base64,UklGRiQAAABXRUJQVlA4IBgAAAAwAQCdASoBAAEAAwA0JaQAA3AA/vuUAAA=';
  const blob = await fetch(webpData).then(r => r.blob());

  return createImageBitmap(blob).then(
    () => true,
    () => false
  );
}

/**
 * Convert image URL to WebP if supported
 */
export function getWebPUrl(url: string, supported: boolean): string {
  if (!supported || !url) return url;

  // If using an image CDN, append format parameter
  // Example: Cloudinary
  if (url.includes('cloudinary.com')) {
    return url.replace(/\.(jpg|jpeg|png)/, '.webp');
  }

  // For local images, just return original
  // In production, you'd use a CDN or build-time conversion
  return url;
}

/**
 * Generate srcset for responsive images
 */
export function generateSrcSet(baseUrl: string, widths: number[]): string {
  return widths
    .map(width => {
      // If using CDN, append width parameter
      // Example: ${baseUrl}?w=${width} ${width}w
      return `${baseUrl} ${width}w`;
    })
    .join(', ');
}

/**
 * Get appropriate sizes attribute for responsive images
 */
export function getResponsiveSizes(breakpoints?: {
  sm?: string;
  md?: string;
  lg?: string;
  xl?: string;
}): string {
  if (!breakpoints) {
    return '100vw';
  }

  const sizes = [];

  if (breakpoints.xl) sizes.push(`(min-width: 1280px) ${breakpoints.xl}`);
  if (breakpoints.lg) sizes.push(`(min-width: 1024px) ${breakpoints.lg}`);
  if (breakpoints.md) sizes.push(`(min-width: 768px) ${breakpoints.md}`);
  if (breakpoints.sm) sizes.push(`(min-width: 640px) ${breakpoints.sm}`);

  sizes.push('100vw');

  return sizes.join(', ');
}

/**
 * Compress image file size (client-side)
 */
export async function compressImage(
  file: File,
  maxWidth: number = 1920,
  maxHeight: number = 1080,
  quality: number = 0.8
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (e) => {
      const img = new Image();

      img.onload = () => {
        const canvas = document.createElement('canvas');
        let { width, height } = img;

        // Calculate new dimensions
        if (width > maxWidth || height > maxHeight) {
          const ratio = Math.min(maxWidth / width, maxHeight / height);
          width *= ratio;
          height *= ratio;
        }

        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Could not get canvas context'));
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);

        canvas.toBlob(
          (blob) => {
            if (blob) {
              resolve(blob);
            } else {
              reject(new Error('Could not compress image'));
            }
          },
          'image/jpeg',
          quality
        );
      };

      img.onerror = () => reject(new Error('Could not load image'));
      img.src = e.target?.result as string;
    };

    reader.onerror = () => reject(new Error('Could not read file'));
    reader.readAsDataURL(file);
  });
}

/**
 * Preload critical images
 */
export function preloadImage(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve();
    img.onerror = reject;
    img.src = src;
  });
}

/**
 * Image CDN configuration
 * Update these values based on your CDN provider
 */
export const IMAGE_CDN_CONFIG = {
  enabled: false, // Set to true when CDN is configured
  baseUrl: '', // e.g., 'https://res.cloudinary.com/your-cloud-name'
  transformations: {
    thumbnail: 'w_150,h_150,c_fill',
    small: 'w_300,h_300,c_limit',
    medium: 'w_600,h_600,c_limit',
    large: 'w_1200,h_1200,c_limit',
  },
};

/**
 * Get CDN URL for image
 */
export function getCDNUrl(
  imagePath: string,
  transformation: keyof typeof IMAGE_CDN_CONFIG.transformations = 'medium'
): string {
  if (!IMAGE_CDN_CONFIG.enabled || !IMAGE_CDN_CONFIG.baseUrl) {
    return imagePath;
  }

  const transform = IMAGE_CDN_CONFIG.transformations[transformation];
  return `${IMAGE_CDN_CONFIG.baseUrl}/${transform}/${imagePath}`;
}

/**
 * Lazy load images using Intersection Observer
 */
export function setupLazyLoading() {
  if (typeof window === 'undefined' || !('IntersectionObserver' in window)) {
    return;
  }

  const imageObserver = new IntersectionObserver(
    (entries, observer) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          const img = entry.target as HTMLImageElement;
          const src = img.dataset.src;

          if (src) {
            img.src = src;
            img.removeAttribute('data-src');
            observer.unobserve(img);
          }
        }
      });
    },
    {
      rootMargin: '50px 0px', // Start loading 50px before image enters viewport
      threshold: 0.01,
    }
  );

  // Observe all images with data-src attribute
  document.querySelectorAll('img[data-src]').forEach((img) => {
    imageObserver.observe(img);
  });
}

/**
 * Initialize image optimization on page load
 */
if (typeof window !== 'undefined') {
  window.addEventListener('DOMContentLoaded', setupLazyLoading);
}

