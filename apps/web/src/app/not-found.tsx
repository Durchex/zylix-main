import Link from "@/components/ui/AppLink";
import { Button } from "@/components/ui/Button";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[55vh] max-w-md flex-col items-center justify-center px-6 py-16 text-center">
      <p className="text-sm font-semibold uppercase tracking-widest text-brand-600 dark:text-accent-400">404</p>
      <h1 className="mt-2 text-2xl font-bold text-ink-900 dark:text-neutral-50">We couldn’t find that page</h1>
      <p className="mt-3 text-sm text-neutral-600 dark:text-neutral-400">
        The product or page may have been removed or the link may be wrong. Browse our categories or search
        for what you need.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link href="/shop">
          <Button variant="cta">Shop all products</Button>
        </Link>
        <Link href="/">
          <Button variant="outline">Home</Button>
        </Link>
      </div>
    </div>
  );
}
