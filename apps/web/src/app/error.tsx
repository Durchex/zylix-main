"use client";

import Link from "@/components/ui/AppLink";
import { useEffect } from "react";
import { Button } from "@/components/ui/Button";

/**
 * Shown when a page fails while rendering — most often because the product
 * data service was briefly unreachable. It says so plainly and offers a retry,
 * rather than the misleading "page not found" a transient outage used to
 * produce. Error renders are never cached, so trying again just works.
 */
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="mx-auto flex min-h-[55vh] max-w-md flex-col items-center justify-center px-6 py-16 text-center">
      <h1 className="text-2xl font-bold text-ink-900 dark:text-neutral-50">We couldn’t load this page</h1>
      <p className="mt-3 text-sm text-neutral-600 dark:text-neutral-400">
        Something went wrong on our side while loading this. It is usually brief — please try again.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Button variant="cta" onClick={reset}>
          Try again
        </Button>
        <Link href="/">
          <Button variant="outline">Go to home page</Button>
        </Link>
      </div>
    </div>
  );
}
