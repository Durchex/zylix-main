"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "@/components/ui/AppLink";
import { formatPrice } from "@/lib/utils";
import type { SpecialOfferView } from "@/types/offer";

const AUTOPLAY_MS = 5000;

/**
 * Home-page hero: one slide per special offer. Every slide uses the same
 * layout and is filled from the offer's data (product photo, name, price,
 * description, free gifts), so adding or changing an offer in the admin panel
 * never needs a new design.
 */
export function OfferSlider({ offers }: { offers: SpecialOfferView[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const count = offers.length;

  const go = useCallback((next: number) => setIndex(((next % count) + count) % count), [count]);

  // Advance on a timer. Only pause while someone is actually interacting (mouse over it,
  // a finger on it) or the tab is hidden. It deliberately does NOT switch off for the
  // "reduce motion" setting any more: many phones have that enabled, which made the
  // slider look frozen — instead the slide change just happens without the animation.
  useEffect(() => {
    if (count < 2 || paused) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") setIndex((i) => (i + 1) % count);
    }, AUTOPLAY_MS);
    return () => window.clearInterval(timer);
  }, [count, paused, index]);

  // A touch or hover pause always ends, even if the matching "leave"/"end" event never arrives
  // (some mobile browsers drop touchend/mouseleave).
  const resumeTimer = useRef<number | null>(null);
  const holdFor = useCallback((ms: number) => {
    setPaused(true);
    if (resumeTimer.current) window.clearTimeout(resumeTimer.current);
    resumeTimer.current = window.setTimeout(() => setPaused(false), ms);
  }, []);
  useEffect(() => () => { if (resumeTimer.current) window.clearTimeout(resumeTimer.current); }, []);

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Special offers"
      className="relative min-w-0 overflow-hidden rounded-xl bg-gradient-brand text-white"
      onMouseEnter={() => holdFor(15000)}
      onMouseLeave={() => {
        if (resumeTimer.current) window.clearTimeout(resumeTimer.current);
        setPaused(false);
      }}
      onTouchStart={(e) => {
        touchStartX.current = e.touches[0]!.clientX;
        holdFor(8000);
      }}
      onTouchEnd={(e) => {
        const start = touchStartX.current;
        touchStartX.current = null;
        holdFor(4000);
        if (start === null) return;
        const dx = e.changedTouches[0]!.clientX - start;
        if (Math.abs(dx) > 40) go(index + (dx < 0 ? 1 : -1));
      }}
    >
      <div
        className="flex transition-transform duration-500 ease-out motion-reduce:duration-0"
        style={{ transform: `translateX(-${index * 100}%)` }}
      >
        {offers.map((offer, i) => (
          <Slide key={offer.id} offer={offer} active={i === index} priority={i === 0} />
        ))}
      </div>

      {count > 1 && (
        <>
          <button
            type="button"
            aria-label="Previous offer"
            onClick={() => go(index - 1)}
            className="absolute left-2 top-1/2 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/25 text-lg backdrop-blur hover:bg-black/40 sm:flex"
          >
            ‹
          </button>
          <button
            type="button"
            aria-label="Next offer"
            onClick={() => go(index + 1)}
            className="absolute right-2 top-1/2 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/25 text-lg backdrop-blur hover:bg-black/40 sm:flex"
          >
            ›
          </button>
          <div className="absolute inset-x-0 bottom-2 flex justify-center gap-1.5">
            {offers.map((offer, i) => (
              <button
                key={offer.id}
                type="button"
                aria-label={`Show offer ${i + 1}`}
                aria-current={i === index}
                onClick={() => go(i)}
                className="flex h-6 items-center px-0.5"
              >
                <span className={`h-2 rounded-full transition-all ${i === index ? "w-6 bg-white" : "w-2 bg-white/50"}`} />
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

function Slide({ offer, active, priority }: { offer: SpecialOfferView; active: boolean; priority: boolean }) {
  const { product, gifts } = offer;
  const price = Number(product.basePrice);
  const compare = product.compareAtPrice ? Number(product.compareAtPrice) : null;
  const percentOff = compare && compare > price ? Math.round((1 - price / compare) * 100) : null;

  return (
    <div className="w-full shrink-0 basis-full" aria-hidden={!active} inert={!active}>
      <div className="grid items-center gap-3 px-4 pb-8 pt-5 sm:gap-6 sm:px-10 sm:pb-10 sm:pt-8 md:grid-cols-[1.05fr_1fr] lg:py-10">
        {/* Copy */}
        <div className="order-2 min-w-0 md:order-1">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-400 px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.12em] text-ink-900 sm:text-[11px]">
            <span aria-hidden="true">🎁</span> Special offer{gifts.length > 0 ? " · free gift" : ""}
            {percentOff ? ` · ${percentOff}% off` : ""}
          </span>
          <h2 className="mt-2.5 line-clamp-2 text-lg font-bold leading-tight tracking-tight sm:mt-3 sm:text-3xl lg:text-4xl">
            {offer.headline}
          </h2>
          {offer.blurb && (
            <p className="mt-1.5 line-clamp-2 text-xs text-white/85 sm:line-clamp-3 sm:text-sm lg:text-base">{offer.blurb}</p>
          )}

          <div className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="text-xl font-extrabold sm:text-3xl">{formatPrice(price, product.currency)}</span>
            {compare && compare > price && (
              <span className="text-sm text-white/70 line-through">{formatPrice(compare, product.currency)}</span>
            )}
          </div>

          {gifts.length > 0 && (
            <div className="mt-3 rounded-xl bg-white/12 p-2.5 ring-1 ring-white/25 sm:p-3">
              <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-accent-300 sm:text-[11px]">
                Get these free when you buy
              </p>
              <ul className="mt-2 flex flex-wrap gap-2">
                {gifts.map((gift, i) => (
                  <li key={`${gift.name}-${i}`} className="flex min-w-0 max-w-full items-center gap-2 rounded-lg bg-white p-1.5 pr-3 text-ink-900 sm:max-w-[16rem] sm:gap-2.5">
                    <span className="relative h-9 w-9 shrink-0 sm:h-11 sm:w-11 overflow-hidden rounded-md bg-neutral-50">
                      {gift.imageUrl && (
                        <Image src={gift.imageUrl} alt="" fill sizes="44px" className="object-contain p-0.5" />
                      )}
                    </span>
                    <span className="min-w-0 text-left">
                      <span className="block truncate text-xs font-bold">{gift.name}</span>
                      {gift.description && (
                        <span className="line-clamp-1 text-[11px] text-neutral-500">{gift.description}</span>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <Link
            href={`/products/${product.slug}`}
            className="mt-3 inline-flex h-10 items-center sm:mt-4 sm:h-11 justify-center rounded-full bg-accent-400 px-6 text-sm font-bold text-ink-900 shadow-elevated transition hover:bg-accent-300 sm:text-base"
          >
            Claim this offer →
          </Link>
        </div>

        {/* Product photo */}
        <div className="order-1 md:order-2">
          <Link href={`/products/${product.slug}`} tabIndex={-1} className="relative mx-auto block aspect-[2/1] w-full max-w-md rounded-2xl bg-white/95 shadow-elevated min-[480px]:aspect-[16/9] md:aspect-square">
            {product.imageUrl && (
              <Image
                src={product.imageUrl}
                alt={product.name}
                fill
                priority={priority}
                sizes="(min-width: 768px) 40vw, 90vw"
                className="object-contain p-2 sm:p-5"
              />
            )}
            {gifts.length > 0 && (
              <span className="absolute -right-1 -top-2 rotate-6 rounded-lg bg-red-600 px-2.5 py-1 text-[11px] font-extrabold uppercase text-white shadow-elevated sm:text-xs">
                + {gifts.length} free
              </span>
            )}
          </Link>
        </div>
      </div>
    </div>
  );
}
