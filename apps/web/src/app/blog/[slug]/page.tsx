import Image from "next/image";
import Link from "@/components/ui/AppLink";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Container } from "@/components/ui/Container";
import { NewsletterSignup } from "@/components/blog/NewsletterSignup";
import { serverApiFetch, serverApiRequest } from "@/lib/server-api";
import type { BlogPostDetail, BlogPostSummary } from "@/types/blog";
import type { PaginatedResult } from "@/types/product";

// Rendered once, then served from cache and refreshed every 5 minutes (like product pages).
export const revalidate = 300;
export async function generateStaticParams() {
  return [];
}

interface BlogPostPageProps {
  params: Promise<{ slug: string }>;
}

// Null only when the post genuinely doesn't exist; an API outage throws so it
// shows the error page instead of a cached 404 (see serverApiFetch).
async function getPost(slug: string) {
  const result = await serverApiFetch<{ post: BlogPostDetail }>(`/blog/${encodeURIComponent(slug)}`, {
    tags: [`blog:${slug}`],
  });
  if (result.status === "error") throw new Error(`Blog API unavailable for "${slug}"`);
  return result.status === "ok" ? (result.data.post ?? null) : null;
}

async function getRelatedPosts(slug: string) {
  const result = await serverApiRequest<PaginatedResult<BlogPostSummary>>("/blog?pageSize=4", {
    tags: ["blog"],
  });
  return (result?.items ?? []).filter((post) => post.slug !== slug).slice(0, 3);
}

export async function generateMetadata({ params }: BlogPostPageProps): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPost(slug).catch(() => null);
  if (!post) return {};

  const description = post.seoDescription ?? post.excerpt ?? undefined;
  return {
    title: post.seoTitle ?? post.title,
    description,
    alternates: { canonical: `/blog/${post.slug}` },
    openGraph: {
      type: "article",
      title: post.seoTitle ?? post.title,
      description,
      url: `/blog/${post.slug}`,
      publishedTime: post.publishedAt ?? undefined,
      images: post.coverImageUrl ? [post.coverImageUrl] : undefined,
    },
    twitter: {
      card: post.coverImageUrl ? "summary_large_image" : "summary",
      title: post.seoTitle ?? post.title,
      description,
      images: post.coverImageUrl ? [post.coverImageUrl] : undefined,
    },
  };
}

export default async function BlogPostPage({ params }: BlogPostPageProps) {
  const { slug } = await params;
  const post = await getPost(slug);

  if (!post) {
    notFound();
  }

  const relatedPosts = await getRelatedPosts(slug);
  const base = process.env.APP_URL ?? "https://www.zylixstore.online";
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.seoDescription ?? post.excerpt ?? undefined,
    image: post.coverImageUrl ?? undefined,
    datePublished: post.publishedAt,
    author: post.author ? { "@type": "Person", name: `${post.author.firstName} ${post.author.lastName}`.trim() } : undefined,
    publisher: { "@type": "Organization", name: "ZylixStore", url: base },
    mainEntityOfPage: `${base}/blog/${post.slug}`,
  };

  return (
    <Container className="max-w-3xl py-8 sm:py-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <Link href="/blog" className="text-sm font-medium text-brand-600 hover:underline">
        ← Back to Blog
      </Link>

      <h1 className="mt-4 text-2xl font-bold tracking-tight text-ink-900 dark:text-neutral-50 sm:text-3xl">{post.title}</h1>
      <p className="mt-2 text-sm text-neutral-500">
        {post.author ? `By ${post.author.firstName} ${post.author.lastName} · ` : ""}
        {new Date(post.publishedAt).toLocaleDateString("en-NG", {
          year: "numeric",
          month: "long",
          day: "numeric",
        })}
      </p>

      {post.coverImageUrl && (
        <div className="relative mt-8 aspect-video overflow-hidden rounded-2xl bg-neutral-50">
          <Image src={post.coverImageUrl} alt={post.title} fill priority sizes="(min-width: 768px) 48rem, 100vw" className="object-cover" />
        </div>
      )}

      {/* contentHtml is authored exclusively through the admin CMS editor (Milestone 9),
          which is responsible for sanitizing this HTML before it's persisted. */}
      <div
        className="blog-content mt-8"
        dangerouslySetInnerHTML={{ __html: post.contentHtml }}
      />

      {relatedPosts.length > 0 && (
        <div className="mt-12 border-t border-neutral-200 pt-8 dark:border-surface-800">
          <h2 className="text-lg font-bold text-ink-900 dark:text-neutral-50">Related articles</h2>
          <div className="mt-4 grid gap-6 sm:grid-cols-3">
            {relatedPosts.map((related) => (
              <Link
                key={related.id}
                href={`/blog/${related.slug}`}
                className="group overflow-hidden rounded-xl border border-neutral-200 bg-white hover:shadow-elevated dark:border-surface-800 dark:bg-surface-900"
              >
                <div className="relative aspect-video bg-neutral-50 dark:bg-surface-800">
                  {related.coverImageUrl && (
                    <Image src={related.coverImageUrl} alt={related.title} fill className="object-cover" />
                  )}
                </div>
                <div className="p-4">
                  <h3 className="line-clamp-2 text-sm font-semibold text-ink-900 group-hover:text-brand-600 dark:text-neutral-50">
                    {related.title}
                  </h3>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      <div className="mt-12">
        <NewsletterSignup />
      </div>
    </Container>
  );
}
