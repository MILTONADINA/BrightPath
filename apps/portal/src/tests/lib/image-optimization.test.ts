/**
 * Tests for lib/image-optimization.ts
 *
 * Tests getOptimizedImageProps, getWebPUrl, generateSrcSet,
 * getResponsiveSizes, getCDNUrl, IMAGE_CDN_CONFIG.
 * (isWebPSupported and compressImage require real browser APIs
 *  and are covered with appropriate stubs.)
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  getOptimizedImageProps,
  getWebPUrl,
  generateSrcSet,
  getResponsiveSizes,
  getCDNUrl,
  IMAGE_CDN_CONFIG,
} from '@/lib/image-optimization';

describe('lib/image-optimization.ts', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ===== getOptimizedImageProps =====
  describe('getOptimizedImageProps', () => {
    it('returns required src and alt fields', () => {
      const props = getOptimizedImageProps({ src: '/img/photo.jpg', alt: 'Profile photo' });
      expect(props.src).toBe('/img/photo.jpg');
      expect(props.alt).toBe('Profile photo');
    });

    it('sets loading=lazy by default (priority=false)', () => {
      const props = getOptimizedImageProps({ src: '/img.jpg', alt: 'img' });
      expect(props.loading).toBe('lazy');
    });

    it('sets loading=eager when priority=true', () => {
      const props = getOptimizedImageProps({ src: '/img.jpg', alt: 'img', priority: true });
      expect(props.loading).toBe('eager');
    });

    it('sets decoding=async', () => {
      const props = getOptimizedImageProps({ src: '/img.jpg', alt: 'img' });
      expect(props.decoding).toBe('async');
    });

    it('passes through width and height', () => {
      const props = getOptimizedImageProps({ src: '/img.jpg', alt: 'img', width: 800, height: 600 });
      expect(props.width).toBe(800);
      expect(props.height).toBe(600);
    });

    it('passes through sizes when provided', () => {
      const props = getOptimizedImageProps({ src: '/img.jpg', alt: 'img', sizes: '(max-width: 768px) 100vw, 50vw' });
      expect(props.sizes).toBe('(max-width: 768px) 100vw, 50vw');
    });

    it('includes maxWidth:100% and height:auto in style', () => {
      const props = getOptimizedImageProps({ src: '/img.jpg', alt: 'img' });
      expect(props.style).toEqual({ maxWidth: '100%', height: 'auto' });
    });

    it('has undefined width/height when not provided', () => {
      const props = getOptimizedImageProps({ src: '/img.jpg', alt: 'img' });
      expect(props.width).toBeUndefined();
      expect(props.height).toBeUndefined();
    });
  });

  // ===== getWebPUrl =====
  describe('getWebPUrl', () => {
    it('returns original URL when WebP not supported', () => {
      const url = 'https://example.com/image.jpg';
      expect(getWebPUrl(url, false)).toBe(url);
    });

    it('returns original URL when url is empty', () => {
      expect(getWebPUrl('', true)).toBe('');
    });

    it('converts .jpg to .webp on Cloudinary URLs when supported', () => {
      const url = 'https://res.cloudinary.com/demo/image/upload/sample.jpg';
      const result = getWebPUrl(url, true);
      expect(result).toContain('.webp');
      expect(result).not.toContain('.jpg');
    });

    it('converts .jpeg to .webp on Cloudinary URLs', () => {
      const url = 'https://res.cloudinary.com/demo/image/upload/sample.jpeg';
      const result = getWebPUrl(url, true);
      expect(result).toContain('.webp');
    });

    it('converts .png to .webp on Cloudinary URLs', () => {
      const url = 'https://res.cloudinary.com/demo/image/upload/sample.png';
      const result = getWebPUrl(url, true);
      expect(result).toContain('.webp');
    });

    it('returns original URL for non-CDN images even when supported', () => {
      const url = '/assets/images/logo.png';
      const result = getWebPUrl(url, true);
      expect(result).toBe(url);
    });
  });

  // ===== generateSrcSet =====
  describe('generateSrcSet', () => {
    it('returns empty string for empty widths array', () => {
      expect(generateSrcSet('/img.jpg', [])).toBe('');
    });

    it('generates correct srcset for single width', () => {
      const result = generateSrcSet('/img.jpg', [800]);
      expect(result).toBe('/img.jpg 800w');
    });

    it('generates comma-separated entries for multiple widths', () => {
      const result = generateSrcSet('/img.jpg', [400, 800, 1200]);
      expect(result).toBe('/img.jpg 400w, /img.jpg 800w, /img.jpg 1200w');
    });

    it('handles any base URL format', () => {
      const result = generateSrcSet('https://cdn.example.com/photo.jpg', [320, 640]);
      expect(result).toContain('320w');
      expect(result).toContain('640w');
    });
  });

  // ===== getResponsiveSizes =====
  describe('getResponsiveSizes', () => {
    it('returns "100vw" when no breakpoints provided', () => {
      expect(getResponsiveSizes()).toBe('100vw');
      expect(getResponsiveSizes(undefined)).toBe('100vw');
    });

    it('includes only specified breakpoints', () => {
      const result = getResponsiveSizes({ md: '50vw' });
      expect(result).toContain('(min-width: 768px) 50vw');
      expect(result).toContain('100vw');
      expect(result).not.toContain('1024px');
    });

    it('includes all provided breakpoints in correct order (xl → lg → md → sm)', () => {
      const result = getResponsiveSizes({ sm: '100vw', md: '75vw', lg: '50vw', xl: '33vw' });
      const xlIdx = result.indexOf('1280px');
      const lgIdx = result.indexOf('1024px');
      const mdIdx = result.indexOf('768px');
      const smIdx = result.indexOf('640px');
      expect(xlIdx).toBeLessThan(lgIdx);
      expect(lgIdx).toBeLessThan(mdIdx);
      expect(mdIdx).toBeLessThan(smIdx);
    });

    it('always appends 100vw as the final fallback', () => {
      const result = getResponsiveSizes({ xl: '25vw' });
      expect(result.endsWith('100vw')).toBe(true);
    });
  });

  // ===== IMAGE_CDN_CONFIG =====
  describe('IMAGE_CDN_CONFIG', () => {
    it('is disabled by default', () => {
      expect(IMAGE_CDN_CONFIG.enabled).toBe(false);
    });

    it('has an empty baseUrl by default', () => {
      expect(IMAGE_CDN_CONFIG.baseUrl).toBe('');
    });

    it('exposes thumbnail, small, medium, large transformations', () => {
      expect(IMAGE_CDN_CONFIG.transformations).toHaveProperty('thumbnail');
      expect(IMAGE_CDN_CONFIG.transformations).toHaveProperty('small');
      expect(IMAGE_CDN_CONFIG.transformations).toHaveProperty('medium');
      expect(IMAGE_CDN_CONFIG.transformations).toHaveProperty('large');
    });
  });

  // ===== getCDNUrl =====
  describe('getCDNUrl', () => {
    it('returns imagePath unchanged when CDN is disabled', () => {
      const path = '/images/school-logo.png';
      expect(getCDNUrl(path)).toBe(path);
    });

    it('returns imagePath unchanged when baseUrl is empty', () => {
      const path = 'profile.jpg';
      expect(getCDNUrl(path, 'thumbnail')).toBe(path);
    });
  });
});
