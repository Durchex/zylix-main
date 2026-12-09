"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import Link from "@/components/ui/AppLink";
import { Container } from "@/components/ui/Container";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import { apiRequest, ApiRequestError } from "@/lib/api-client";
import { useAuthStore } from "@/store/auth.store";
import { whatsAppHref } from "@/lib/contact";

const schema = z.object({
  name: z.string().trim().min(2, "Please enter your name"),
  email: z.string().trim().email("Enter a valid email address"),
  phone: z
    .string()
    .trim()
    .min(7, "Enter your phone number")
    .regex(/^[+\d][\d\s()-]+$/, "Enter a valid phone number"),
  productName: z.string().trim().min(2, "Tell us what you're looking for"),
  details: z.string().trim().max(1000).optional(),
  website: z.string().max(0).optional(),
});
type Values = z.infer<typeof schema>;

export function RequestProductForm() {
  const user = useAuthStore((s) => s.user);
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setValue,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema) });

  // Prefill from a search term (?q=) and from the signed-in account.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("q");
    if (q && !getValues("productName")) setValue("productName", q.slice(0, 200));
  }, [getValues, setValue]);
  useEffect(() => {
    if (!user) return;
    if (!getValues("name")) setValue("name", `${user.firstName} ${user.lastName}`.trim());
    if (!getValues("email")) setValue("email", user.email);
  }, [user, getValues, setValue]);

  async function onSubmit(values: Values) {
    setError(null);
    try {
      const res = await apiRequest<{ message: string }>("/product-requests", { method: "POST", body: values });
      setDone(res.message);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Something went wrong. Please try again.");
    }
  }

  if (done) {
    return (
      <Container className="max-w-xl py-10 sm:py-16">
        <div className="rounded-2xl border border-neutral-200 bg-white p-6 text-center shadow-card dark:border-surface-800 dark:bg-surface-900 sm:p-10">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-success-subtle text-success">
            <svg viewBox="0 0 20 20" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M4 10.5l4 4 8-9" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <h1 className="mt-4 text-2xl font-bold text-ink-900 dark:text-neutral-50">We&apos;re on your request!</h1>
          <p className="mt-2 text-neutral-600 dark:text-neutral-400">
            Thanks — we&apos;ve started searching for it. We&apos;ll give you feedback by email, phone or WhatsApp as soon as
            we find it.
          </p>
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <Link href="/shop">
              <Button className="w-full sm:w-auto">Keep shopping</Button>
            </Link>
            <a href={whatsAppHref("Hi ZylixStore, I just requested a product on your website.")} target="_blank" rel="noreferrer noopener">
              <Button variant="outline" className="w-full sm:w-auto">Chat on WhatsApp</Button>
            </a>
          </div>
        </div>
      </Container>
    );
  }

  return (
    <Container className="max-w-xl py-8 sm:py-14">
      <h1 className="text-2xl font-bold tracking-tight text-ink-900 dark:text-neutral-50 sm:text-3xl">Request a product</h1>
      <p className="mt-2 text-neutral-600 dark:text-neutral-400">
        Can&apos;t find what you need? Tell us what you&apos;re looking for and we&apos;ll search for it and get back to
        you.
      </p>

      {error && <Alert variant="error" className="mt-5">{error}</Alert>}

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-6 space-y-4">
        <Input label="What are you looking for?" placeholder="e.g. Samsung 65-inch QLED TV" error={errors.productName?.message} {...register("productName")} />
        <Textarea label="More details (optional)" rows={3} placeholder="Brand, model, size, colour, budget…" error={errors.details?.message} {...register("details")} />
        <Input label="Your name" autoComplete="name" error={errors.name?.message} {...register("name")} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Email" type="email" autoComplete="email" error={errors.email?.message} {...register("email")} />
          <Input label="Phone / WhatsApp" type="tel" autoComplete="tel" placeholder="0813 584 4656" error={errors.phone?.message} {...register("phone")} />
        </div>
        {/* Honeypot — hidden from people, tempting to bots. */}
        <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
          <label>
            Website
            <input type="text" tabIndex={-1} autoComplete="off" {...register("website")} />
          </label>
        </div>
        <Button type="submit" size="lg" isLoading={isSubmitting} className="w-full">
          Send request
        </Button>
      </form>
    </Container>
  );
}
