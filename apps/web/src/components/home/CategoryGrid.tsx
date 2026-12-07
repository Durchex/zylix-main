import Image from "next/image";
import Link from "@/components/ui/AppLink";
import { Container } from "@/components/ui/Container";
import { CategoryIcon } from "@/components/home/CategoryIcon";
import { serverApiRequest } from "@/lib/server-api";
import type { CategorySummary } from "@/types/product";

/**
 * "Shop by Category" — driven by the real Category collection, since the
 * storefront's categories are admin-managed and hardcoding them here would go
 * stale the moment one is renamed or added.
 *
 * On phones this is a single swipeable row of round icon tiles (the way
 * marketplace apps do it) instead of a tall grid, so the first screens of the
 * home page aren't spent scrolling past 19 boxes. From `sm` up it becomes a
 * wrapping grid of cards.
 *
 * Each tile shows the category's own image when an admin uploaded one, and
 * otherwise an icon chosen from the category itself (see CategoryIcon).
 */
export async function CategoryGrid() {
  const result = await serverApiRequest<{ categories: CategorySummary[] }>("/categories", {
    tags: ["categories"],
  });
  const categories = (result?.categories ?? []).filter((c) => !c.parentId);

  if (categories.length === 0) return null;

  return (
    <Container className="px-4 py-5 sm:px-6 sm:py-10">
      <div className="flex items-end justify-between gap-4">
        <h2 className="text-lg font-bold tracking-tight text-ink-900 dark:text-neutral-50 sm:text-2xl">
          Shop by Category
        </h2>
        <Link
          href="/shop"
          className="flex shrink-0 items-center gap-1 text-sm font-semibold text-brand-600 hover:underline dark:text-accent-400"
        >
          <span className="sm:hidden">See all</span>
          <span className="hidden sm:inline">View All Categories</span>
          <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M4 10h11M11 6l4 4-4 4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </Link>
      </div>

      <div
        className="-mx-4 mt-4 flex scroll-pl-4 snap-x gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:mx-0 sm:mt-6 sm:scroll-pl-0 sm:grid sm:grid-cols-3 sm:gap-4 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-5 xl:grid-cols-7"
      >
        {categories.map((category) => (
          <Link
            key={category.id}
            href={`/shop/${category.slug}`}
            className="group flex w-[76px] shrink-0 snap-start flex-col items-center gap-2 text-center sm:w-auto sm:gap-3 sm:rounded-2xl sm:border sm:border-neutral-200 sm:bg-white sm:p-4 sm:transition-all sm:hover:-translate-y-0.5 sm:hover:border-brand-300 sm:hover:shadow-elevated dark:sm:border-surface-800 dark:sm:bg-surface-900 dark:sm:hover:border-brand-600"
          >
            <div className="relative flex h-16 w-16 items-center justify-center overflow-hidden rounded-full bg-brand-50 text-brand-600 ring-1 ring-brand-100 transition-colors group-hover:bg-brand-100 sm:h-20 sm:w-full sm:rounded-xl sm:bg-neutral-50 sm:ring-0 dark:bg-surface-800 dark:text-accent-400 dark:ring-surface-700 dark:sm:bg-surface-800">
              {category.imageUrl ? (
                <Image
                  src={category.imageUrl}
                  alt=""
                  fill
                  sizes="(min-width: 1280px) 14vw, (min-width: 640px) 30vw, 64px"
                  className="object-contain p-2 transition-transform duration-300 group-hover:scale-105 sm:p-3"
                />
              ) : (
                <CategoryIcon slug={category.slug} name={category.name} className="h-8 w-8 sm:h-10 sm:w-10" />
              )}
            </div>
            <span className="line-clamp-2 text-[11px] font-medium leading-tight text-ink-900 sm:text-sm sm:font-semibold dark:text-neutral-100">
              {category.name}
            </span>
          </Link>
        ))}
      </div>
    </Container>
  );
}
