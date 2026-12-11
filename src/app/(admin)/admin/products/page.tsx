"use client";

import * as React from "react";
import { Store, Boxes, EyeOff, Eye, Package } from "lucide-react";
import { MediaImage } from "@/components/marketplace/media-image";
import { PRODUCT_IMAGE_FALLBACK } from "@/lib/media";
import { type ColumnDef } from "@tanstack/react-table";
import { cn } from "@/lib/utils";
import { DataTable } from "@/components/data-table";
import { DataTableRowActions } from "@/components/data-table-row-actions";
import { StatusBadge } from "@/components/marketplace/status-badge";
import { Button } from "@/components/ui/button";
import {
  DetailHero,
  DetailItem,
  DetailList,
  DetailSection,
  DetailSheet,
  DetailSheetBody,
  DetailSheetFooter,
  DetailSheetHeader,
} from "@/components/detail-sheet";
import { useProducts } from "@/hooks/use-products";
import { Skeleton } from "@/components/ui/skeleton";
import { AdminMetricCard } from "@/components/admin/admin-metric-card";
import type { Product } from "@/types/marketplace";

function ProductsSkeleton() {
  return (
    <div className="w-full space-y-6">
      <div className="space-y-1">
        <Skeleton className="h-7 w-48 rounded-md" />
        <Skeleton className="h-3 w-72 rounded-md" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-24 rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-96 rounded-2xl" />
    </div>
  );
}

function getProductImage(product: Product): string {
  if (product.image) return product.image;
  if (product.images && product.images.length > 0) {
    const first = product.images[0];
    return typeof first === "string" ? first : first.url || "";
  }
  return "";
}

export default function AdminProductsPage() {
  const { products, isLoading, error } = useProducts();

  const [selectedProduct, setSelectedProduct] = React.useState<Product | null>(
    null,
  );

  const totalProducts = products.length;
  const publishedProducts = products.filter(
    (p) => p.status === "PUBLISHED" || p.status === "ACTIVE",
  ).length;
  const draftProducts = products.filter((p) => p.status === "DRAFT").length;

  const columns = React.useMemo<ColumnDef<Product, unknown>[]>(
    () => [
      {
        accessorKey: "image",
        header: "Photo",
        cell: ({ row }) => {
          const imgUrl = getProductImage(row.original);
          return (
            <div className="relative size-10 rounded-lg bg-muted border border-border/40 overflow-hidden shrink-0">
              <MediaImage src={imgUrl} fallback={PRODUCT_IMAGE_FALLBACK} alt={row.original.name} fill sizes="40px" className="object-cover" fallbackClassName="object-cover" />
            </div>
          );
        },
      },
      {
        accessorKey: "name",
        header: "Product",
        cell: ({ row }) => (
          <div className="space-y-0.5 max-w-[220px]">
            <button
              onClick={() => setSelectedProduct(row.original)}
              className="block line-clamp-2 text-left text-sm font-medium text-foreground transition-colors hover:text-primary cursor-pointer text-wrap" title={row.original.name}>
              {row.original.name}
            </button>
            {(row.original.category?.name || row.original.brand) && (
              <p className="truncate text-[11px] text-muted-foreground" title={row.original.category?.name || row.original.brand || undefined}>
                {row.original.category?.name || row.original.brand}
              </p>
            )}
          </div>
        ),
      },
      {
        accessorKey: "vendor",
        header: "Store",
        cell: ({ row }) => (
          <span className="text-xs font-medium text-foreground flex items-center gap-1.5">
            <Store className="w-3.5 h-3.5 text-muted-foreground" />
            {row.original.vendor?.storeName || "Unknown store"}
          </span>
        ),
      },
      {
        accessorKey: "basePrice",
        header: "Price",
        cell: ({ row }) => (
          <span className="text-xs font-medium text-foreground">
            UGX {Number(row.original.basePrice).toLocaleString("en-UG")}
          </span>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        accessorKey: "inventoryCount",
        header: "Stock",
        cell: ({ row }) => (
          <span
            className={cn(
              "text-xs font-medium",
              row.original.inventoryCount === 0
                ? "text-rose-500"
                : row.original.inventoryCount <= 5
                  ? "text-amber-500"
                  : "text-foreground",
            )}>
            {(row.original.inventoryCount ?? 0) === 0 ? "Out of stock" : String(row.original.inventoryCount) + " in stock"}
          </span>
        ),
      },
      {
        id: "actions",
        header: () => <div className="text-right">View</div>,
        cell: ({ row }) => <DataTableRowActions actions={[{ id: "view", label: "View product details", icon: Eye, onSelect: () => setSelectedProduct(row.original) }]} />,
      },
    ],
    [],
  );

  if (isLoading && products.length === 0) return <ProductsSkeleton />;

  return (
    <div className="w-full space-y-6 animate-in fade-in duration-300">
      <div className="space-y-1 select-none">
        <h2 className="text-xl font-medium tracking-tight text-foreground flex items-center gap-2">
          <Package className="w-5 h-5" />
          All Products
        </h2>
        <p className="text-xs text-muted-foreground">
          View every product listed across all vendor stores. Use search to find
          specific items by name, brand, or store.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <AdminMetricCard label="Total Products" value={totalProducts} icon={Boxes} />
        <AdminMetricCard label="Published" value={publishedProducts} icon={Eye} />
        <AdminMetricCard label="Drafts" value={draftProducts} icon={EyeOff} tone="warning" />
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 text-xs font-medium">
          {error}
        </div>
      )}

      <DataTable
        columns={columns}
        data={products}
        getRowId={(row) => row.id}
        isLoading={isLoading}
        features={{ search: true }}
        searchPlaceholder="Search products..."
        getSearchText={(product) => [product.name, product.brand, product.slug, product.vendor?.storeName].filter(Boolean).join(" ")}
      />

      <DetailSheet
        open={!!selectedProduct}
        onOpenChange={(open) => !open && setSelectedProduct(null)}>
        {selectedProduct && (
          <>
            <DetailSheetHeader
              eyebrow={selectedProduct.vendor?.storeName ? `Product · ${selectedProduct.vendor.storeName}` : "Product"}
              title={selectedProduct.name}
              description={selectedProduct.category?.name}
              badges={<StatusBadge status={selectedProduct.status} />}
            />
            <DetailSheetBody>
              <div className="relative mx-auto aspect-square w-full max-w-xs overflow-hidden rounded-2xl border bg-muted">
                <MediaImage src={getProductImage(selectedProduct)} fallback={PRODUCT_IMAGE_FALLBACK} alt={selectedProduct.name} fill sizes="320px" className="object-cover" fallbackClassName="object-contain p-[18%]" />
              </div>
              <DetailHero
                label="Base price"
                value={`UGX ${Number(selectedProduct.basePrice).toLocaleString("en-UG")}`}
                meta={`${selectedProduct.inventoryCount ?? 0} units in stock`}
              />
              <DetailSection title="Catalog">
                <DetailList>
                  <DetailItem label={<span className="inline-flex items-center gap-2"><Store className="size-3.5" />Store</span>}>{selectedProduct.vendor?.storeName}</DetailItem>
                  <DetailItem label="Category">{selectedProduct.category?.name}</DetailItem>
                  <DetailItem label="Brand">{selectedProduct.brand}</DetailItem>
                  <DetailItem label="SKU" mono copyValue={selectedProduct.sku || null}>{selectedProduct.sku}</DetailItem>
                  <DetailItem label="Product ID" mono copyValue={selectedProduct.id}>{selectedProduct.id}</DetailItem>
                </DetailList>
              </DetailSection>
              {selectedProduct.description && (
                <DetailSection title="Description">
                  <p className="whitespace-pre-wrap leading-relaxed text-muted-foreground">{selectedProduct.description}</p>
                </DetailSection>
              )}
            </DetailSheetBody>
            <DetailSheetFooter>
              <Button variant="outline" onClick={() => setSelectedProduct(null)}>Close</Button>
            </DetailSheetFooter>
          </>
        )}
      </DetailSheet>
    </div>
  );
}
