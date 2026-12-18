"use client";

import { useEffect, useRef, useState } from "react";

type Props = {
  src: string;
  alt: string;
  className?: string;
  priority?: boolean;
};

/**
 * Product photos are hot-linked from free-licence sources (Wikimedia Commons,
 * Unsplash, Pexels). If a source is unreachable we show a neutral tile
 * instead of a broken-image icon.
 */
export function ProductImage({ src, alt, className = "", priority }: Props) {
  const [failed, setFailed] = useState(false);
  const ref = useRef<HTMLImageElement>(null);

  // A server-rendered <img> can fail before React hydrates, so onError never
  // fires. Check once after mount for an image that finished with no pixels.
  useEffect(() => {
    const img = ref.current;
    if (img && img.complete && img.naturalWidth === 0) setFailed(true);
  }, [src]);

  if (failed || !src) {
    return (
      <div
        role="img"
        aria-label={`${alt} (image unavailable)`}
        className={`flex items-center justify-center bg-canvas text-xs text-muted ${className}`}
      >
        Image unavailable
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={ref}
      src={src}
      alt={alt}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-contain mix-blend-multiply ${className}`}
    />
  );
}
