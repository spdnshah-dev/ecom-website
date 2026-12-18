"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ProductImage } from "./product-image";
import { ChevronRight } from "./icons";

export type Slide = {
  id: string;
  eyebrow: string;
  title: string;
  body: string;
  cta: { label: string; href: string };
  image: { src: string; alt: string };
  /** Tailwind background class for the slide. */
  tone: string;
};

const INTERVAL = 6000;

export function HeroCarousel({ slides }: { slides: Slide[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused || slides.length < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setTimeout(() => setIndex((i) => (i + 1) % slides.length), INTERVAL);
    return () => clearTimeout(t);
  }, [index, paused, slides.length]);

  const go = (i: number) => setIndex((i + slides.length) % slides.length);

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Current offers"
      className="relative overflow-hidden rounded-xl"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      <div className="grid">
        {slides.map((s, i) => (
          <div
            key={s.id}
            role="group"
            aria-roledescription="slide"
            aria-label={`${i + 1} of ${slides.length}`}
            aria-hidden={i !== index}
            inert={i !== index}
            className={`col-start-1 row-start-1 grid items-center gap-6 px-6 py-8 transition-opacity duration-300 sm:px-12 sm:py-12 md:grid-cols-[1.1fr_1fr] ${s.tone} ${
              i === index ? "opacity-100" : "pointer-events-none opacity-0"
            }`}
          >
            <div className="max-w-lg">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-white/80">
                {s.eyebrow}
              </p>
              <h2 className="mt-3 text-3xl font-semibold leading-[1.1] tracking-[-0.02em] text-white sm:text-[44px]">
                {s.title}
              </h2>
              <p className="mt-3 text-base leading-relaxed text-white/85 sm:text-lg">{s.body}</p>
              <Link
                href={s.cta.href}
                className="mt-6 inline-flex h-12 items-center gap-1.5 rounded-lg bg-white px-6 font-medium text-ink hover:bg-white/90"
              >
                {s.cta.label}
                <ChevronRight size={18} />
              </Link>
            </div>
            <div className="mx-auto aspect-[4/3] w-full max-w-[240px] rounded-lg bg-white p-4 sm:p-6 md:max-w-md">
              <ProductImage
                src={s.image.src}
                alt={s.image.alt}
                priority={i === 0}
                className="h-full w-full"
              />
            </div>
          </div>
        ))}
      </div>

      {slides.length > 1 && (
        <div className="absolute bottom-4 left-6 flex items-center gap-2 sm:left-12">
          {slides.map((s, i) => (
            <button
              key={s.id}
              type="button"
              aria-label={`Show offer ${i + 1}`}
              aria-current={i === index}
              onClick={() => go(i)}
              className="flex size-6 items-center justify-center"
            >
              <span
                className={`block h-1.5 rounded-full bg-white transition-all duration-200 ${
                  i === index ? "w-6" : "w-1.5 opacity-50"
                }`}
              />
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
