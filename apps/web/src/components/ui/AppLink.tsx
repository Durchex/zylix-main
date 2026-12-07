import NextLink from "next/link";
import type { ComponentProps } from "react";

/**
 * The site's link component: next/link with prefetching off unless a caller
 * asks for it.
 *
 * Next.js normally pre-loads the page behind every link that scrolls into
 * view. On a shop page with 24 product cards, plus the menus and footer, one
 * visit fired 50–115 background requests — each one a billable serverless
 * invocation on Vercel, almost none of them ever clicked. With prefetching
 * off, a page is only fetched when the shopper actually taps the link.
 */
export default function Link({ prefetch = false, ...props }: ComponentProps<typeof NextLink>) {
  return <NextLink prefetch={prefetch} {...props} />;
}
