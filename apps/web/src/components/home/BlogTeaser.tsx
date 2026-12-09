import Image from "next/image";
import Link from "@/components/ui/AppLink";
import { Container } from "@/components/ui/Container";
import { serverApiRequest } from "@/lib/server-api";
import type { BlogPostSummary } from "@/types/blog";
import type { PaginatedResult } from "@/types/product";

/** "From our blog" strip on the home page — gives the blog a visible entry point. */
export async function BlogTeaser() {
  const result = await serverApiRequest<PaginatedResult<BlogPostSummary>>("/blog?pageSize=3", { tags: ["blog"] });
  const posts = result?.items ?? [];
  if (posts.length === 0) return null;

  return (
    <Container className="py-8 sm:py-10">
      <div className="flex items-end justify-between gap-3">
        <h2 className="text-xl font-bold tracking-tight text-ink-900 dark:text-neutral-50 sm:text-2xl">
          From our blog
        </h2>
        <Link href="/blog" className="text-sm font-semibold text-brand-600 hover:underline">
          View all →
        </Link>
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {posts.map((post) => (
          <Link
            key={post.id}
            href={`/blog/${post.slug}`}
            className="group flex overflow-hidden rounded-xl border border-neutral-200 bg-white hover:shadow-elevated dark:border-surface-800 dark:bg-surface-900 sm:flex-col"
          >
            <div className="relative aspect-square w-28 shrink-0 bg-neutral-50 dark:bg-surface-800 sm:aspect-video sm:w-full">
              {post.coverImageUrl && (
                <Image src={post.coverImageUrl} alt="" fill sizes="(min-width: 640px) 33vw, 112px" className="object-cover" />
              )}
            </div>
            <div className="min-w-0 p-3 sm:p-4">
              <h3 className="line-clamp-2 text-sm font-semibold text-ink-900 group-hover:text-brand-600 dark:text-neutral-50 sm:text-base">
                {post.title}
              </h3>
              {post.excerpt && (
                <p className="mt-1 line-clamp-2 text-xs text-neutral-600 dark:text-neutral-400 sm:text-sm">{post.excerpt}</p>
              )}
            </div>
          </Link>
        ))}
      </div>
    </Container>
  );
}
