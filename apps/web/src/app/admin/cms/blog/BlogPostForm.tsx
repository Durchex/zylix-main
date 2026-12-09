"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { Select } from "@/components/ui/Select";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import { Card, CardBody } from "@/components/ui/Card";
import { ImageUploadField } from "@/components/admin/ImageUploadField";
import { adminBlogApi } from "@/lib/api/admin";
import { ApiRequestError, uploadFile } from "@/lib/api-client";

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

function slugify(text: string) {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

export function BlogPostForm({ postId }: { postId?: string }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [excerpt, setExcerpt] = useState("");
  const [content, setContent] = useState("");
  const [cover, setCover] = useState("");
  const [status, setStatus] = useState<"DRAFT" | "PUBLISHED">("DRAFT");
  const [seoTitle, setSeoTitle] = useState("");
  const [seoDescription, setSeoDescription] = useState("");
  const [preview, setPreview] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const editor = useRef<HTMLTextAreaElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!postId) return;
    adminBlogApi
      .getById(postId)
      .then(({ post }) => {
        const p = post as typeof post & { seoTitle?: string | null; seoDescription?: string | null };
        setTitle(p.title);
        setSlug(p.slug);
        setSlugTouched(true);
        setExcerpt(p.excerpt ?? "");
        setContent(p.contentHtml);
        setCover(p.coverImageUrl ?? "");
        setStatus(p.status);
        setSeoTitle(p.seoTitle ?? "");
        setSeoDescription(p.seoDescription ?? "");
      })
      .catch((err) => setError(err instanceof ApiRequestError ? err.message : "Something went wrong."));
  }, [postId]);

  /** Wraps the selected text (or inserts a placeholder) at the cursor. */
  function insert(before: string, after = "", placeholder = "") {
    const el = editor.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = content.slice(start, end) || placeholder;
    const next = content.slice(0, start) + before + selected + after + content.slice(end);
    setContent(next);
    requestAnimationFrame(() => {
      el.focus();
      el.selectionStart = start + before.length;
      el.selectionEnd = start + before.length + selected.length;
    });
  }

  function addLink() {
    const url = window.prompt("Link address (https://…)");
    if (url) insert(`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">`, "</a>", "link text");
  }

  async function addImage(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const { url } = await uploadFile("/admin/uploads", file);
      const alt = window.prompt("Describe the image (helps SEO and accessibility)") ?? "";
      insert(`\n<figure><img src="${url}" alt="${esc(alt)}" /></figure>\n`);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Image upload failed.");
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!title.trim()) return setError("Add a title.");
    if (!SLUG.test(slug)) return setError("The web address (slug) may only use lowercase letters, numbers and hyphens.");
    if (!content.trim()) return setError("Write some content.");
    const payload: Record<string, unknown> = {
      title: title.trim(),
      slug,
      excerpt: excerpt.trim() || undefined,
      contentHtml: content,
      coverImageUrl: cover || undefined,
      status,
      seoTitle: seoTitle.trim() || undefined,
      seoDescription: seoDescription.trim() || undefined,
    };
    setSaving(true);
    try {
      if (postId) await adminBlogApi.update(postId, payload);
      else await adminBlogApi.create(payload);
      router.push("/admin/cms/blog");
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Something went wrong.");
    } finally {
      setSaving(false);
    }
  }

  const tool = "rounded-lg border border-neutral-300 px-2.5 py-1 text-sm font-medium hover:bg-neutral-50 dark:border-surface-700 dark:hover:bg-surface-800";

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      {error && <Alert variant="error">{error}</Alert>}

      <Card>
        <CardBody className="space-y-4">
          <Input
            label="Title"
            value={title}
            maxLength={200}
            onChange={(e) => {
              setTitle(e.target.value);
              if (!slugTouched) setSlug(slugify(e.target.value));
            }}
          />
          <Input
            label="Web address (slug)"
            value={slug}
            helperText={`/blog/${slug || "your-post"}`}
            onChange={(e) => {
              setSlugTouched(true);
              setSlug(e.target.value);
            }}
          />
          <ImageUploadField label="Cover image" value={cover} onChange={setCover} />
          <Textarea
            label="Summary"
            rows={2}
            maxLength={300}
            helperText="Shown on the blog list and in Google results if no search description is set."
            value={excerpt}
            onChange={(e) => setExcerpt(e.target.value)}
          />
        </CardBody>
      </Card>

      <Card>
        <CardBody className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <p className="mr-auto text-sm font-medium text-neutral-700 dark:text-neutral-300">Article</p>
            <button type="button" className={tool} onClick={() => insert("<h2>", "</h2>", "Heading")}>H2</button>
            <button type="button" className={tool} onClick={() => insert("<h3>", "</h3>", "Subheading")}>H3</button>
            <button type="button" className={`${tool} font-bold`} onClick={() => insert("<strong>", "</strong>", "bold")}>B</button>
            <button type="button" className={`${tool} italic`} onClick={() => insert("<em>", "</em>", "italic")}>I</button>
            <button type="button" className={tool} onClick={() => insert("<ul>\n<li>", "</li>\n</ul>", "item")}>• List</button>
            <button type="button" className={tool} onClick={addLink}>Link</button>
            <button type="button" className={tool} disabled={uploading} onClick={() => fileInput.current?.click()}>
              {uploading ? "Uploading…" : "Image"}
            </button>
            <input ref={fileInput} type="file" accept="image/*" className="hidden" onChange={addImage} />
            <button type="button" className={`${tool} ${preview ? "bg-brand-50 dark:bg-brand-900/40" : ""}`} onClick={() => setPreview((p) => !p)}>
              {preview ? "Edit" : "Preview"}
            </button>
          </div>
          {preview ? (
            <div className="blog-content min-h-[16rem] rounded-xl border border-neutral-200 p-4 dark:border-surface-800" dangerouslySetInnerHTML={{ __html: content }} />
          ) : (
            <textarea
              ref={editor}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={16}
              placeholder="Write your article. Use the buttons above for headings, bold, lists, links and pictures — or paste HTML."
              className="w-full rounded-xl border border-neutral-300 bg-white p-3 font-mono text-sm text-ink-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:border-surface-700 dark:bg-surface-900 dark:text-neutral-100"
            />
          )}
          <p className="text-xs text-neutral-500">Unsafe code is stripped automatically when the post is saved.</p>
        </CardBody>
      </Card>

      <Card>
        <CardBody className="space-y-4">
          <h2 className="font-semibold text-ink-900 dark:text-neutral-50">Google search (SEO)</h2>
          <Input label="Search title" value={seoTitle} maxLength={200} helperText="Leave empty to use the post title. About 55–60 characters works best." onChange={(e) => setSeoTitle(e.target.value)} />
          <Textarea label="Search description" rows={2} maxLength={300} helperText="About 150 characters. Leave empty to use the summary." value={seoDescription} onChange={(e) => setSeoDescription(e.target.value)} />
          <Select label="Status" value={status} onChange={(e) => setStatus(e.target.value as "DRAFT" | "PUBLISHED")}>
            <option value="DRAFT">Draft — only you can see it</option>
            <option value="PUBLISHED">Published — visible on the blog and to Google</option>
          </Select>
        </CardBody>
      </Card>

      <Button type="submit" isLoading={saving}>
        {postId ? "Save changes" : "Save post"}
      </Button>
    </form>
  );
}
