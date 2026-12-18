import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-lg px-4 py-24 text-center">
      <h1 className="text-3xl font-semibold tracking-tight text-ink">Page not found</h1>
      <p className="mt-2 text-ink-soft">This product or category doesn&apos;t exist on Shopkart.</p>
      <Link
        href="/"
        className="mt-6 inline-flex h-11 items-center rounded-lg bg-accent px-6 font-medium text-white hover:bg-accent-strong"
      >
        Go to the home page
      </Link>
    </div>
  );
}
