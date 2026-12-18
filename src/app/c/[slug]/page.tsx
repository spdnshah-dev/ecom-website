import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { categories, getCategory } from "@/lib/catalog";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { CategoryBrowser } from "@/components/category-browser";

export function generateStaticParams() {
  return categories.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata(props: PageProps<"/c/[slug]">): Promise<Metadata> {
  const { slug } = await props.params;
  const category = getCategory(slug);
  if (!category) return {};
  return {
    title: category.name,
    description: `${category.products.length} ${category.name.toLowerCase()} with sourced Indian prices. ${category.tagline}`,
  };
}

export default async function CategoryPage(props: PageProps<"/c/[slug]">) {
  const { slug } = await props.params;
  const category = getCategory(slug);
  if (!category) notFound();

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6">
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: category.name }]} />
      <header className="mb-8">
        <h1 className="text-4xl font-semibold tracking-[-0.02em] text-ink">{category.name}</h1>
        <p className="mt-2 max-w-2xl text-ink-soft">{category.tagline}</p>
      </header>
      {category.products.length > 0 ? (
        <CategoryBrowser products={category.products} />
      ) : (
        <div className="rounded-lg bg-surface px-6 py-16 text-center">
          <p className="font-medium text-ink">Products for this category are being added.</p>
          <p className="mt-1 text-sm text-muted">
            Prices and photos are still being researched. Check back soon.
          </p>
        </div>
      )}
    </div>
  );
}
