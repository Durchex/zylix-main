import { apiRequest } from "@/lib/api-client";
import type {
  AdminBlogPost,
  AdminBrand,
  AdminCategory,
  AdminOrderDetail,
  AdminOrderSummary,
  AdminProduct,
  AdminShippingZone,
  AdminUser,
  AuditLogEntry,
  DashboardStats,
  OrderStatus,
} from "@/types/admin";
import type { PaginatedResult } from "@/types/product";

export interface AdminProductListParams {
  status?: "DRAFT" | "ACTIVE" | "ARCHIVED";
  search?: string;
  page?: number;
  pageSize?: number;
  categoryId?: string;
  sort?: "newest" | "price_asc" | "price_desc" | "name";
  minPrice?: number;
  maxPrice?: number;
}

function buildQuery(params: object): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params as Record<string, unknown>)) {
    if (value !== undefined && value !== null && value !== "") {
      search.set(key, String(value));
    }
  }
  const query = search.toString();
  return query ? `?${query}` : "";
}

export const adminProductsApi = {
  list(params: AdminProductListParams = {}) {
    return apiRequest<PaginatedResult<AdminProduct>>(`/admin/products${buildQuery(params)}`);
  },
  getById(id: string) {
    return apiRequest<{ product: AdminProduct }>(`/admin/products/${id}`);
  },
  create(input: Record<string, unknown>) {
    return apiRequest<{ product: AdminProduct }>("/admin/products", { method: "POST", body: input });
  },
  bulkCreate(products: Record<string, unknown>[]) {
    return apiRequest<{ succeeded: AdminProduct[]; failed: Array<{ index: number; name: string; error: string }> }>(
      "/admin/products/bulk",
      { method: "POST", body: { products } },
    );
  },
  update(id: string, input: Record<string, unknown>) {
    return apiRequest<{ product: AdminProduct }>(`/admin/products/${id}`, {
      method: "PATCH",
      body: input,
    });
  },
  remove(id: string) {
    return apiRequest<void>(`/admin/products/${id}`, { method: "DELETE" });
  },
};

export const adminCategoriesApi = {
  list() {
    return apiRequest<{ categories: AdminCategory[] }>("/admin/categories");
  },
  create(input: Record<string, unknown>) {
    return apiRequest<{ category: AdminCategory }>("/admin/categories", {
      method: "POST",
      body: input,
    });
  },
  update(id: string, input: Record<string, unknown>) {
    return apiRequest<{ category: AdminCategory }>(`/admin/categories/${id}`, {
      method: "PATCH",
      body: input,
    });
  },
  remove(id: string) {
    return apiRequest<void>(`/admin/categories/${id}`, { method: "DELETE" });
  },
};

export const adminBrandsApi = {
  list() {
    return apiRequest<{ brands: AdminBrand[] }>("/admin/brands");
  },
  create(input: Record<string, unknown>) {
    return apiRequest<{ brand: AdminBrand }>("/admin/brands", { method: "POST", body: input });
  },
  update(id: string, input: Record<string, unknown>) {
    return apiRequest<{ brand: AdminBrand }>(`/admin/brands/${id}`, { method: "PATCH", body: input });
  },
  remove(id: string) {
    return apiRequest<void>(`/admin/brands/${id}`, { method: "DELETE" });
  },
};

export const adminDashboardApi = {
  getStats() {
    return apiRequest<DashboardStats>("/admin/dashboard/stats");
  },
};

export const adminOrdersApi = {
  list(params: { status?: OrderStatus; search?: string; page?: number; pageSize?: number } = {}) {
    return apiRequest<PaginatedResult<AdminOrderSummary>>(`/admin/orders${buildQuery(params)}`);
  },
  getById(id: string) {
    return apiRequest<{ order: AdminOrderDetail }>(`/admin/orders/${id}`);
  },
  updateStatus(id: string, status: OrderStatus, note?: string) {
    return apiRequest<{ order: AdminOrderDetail }>(`/admin/orders/${id}/status`, {
      method: "PATCH",
      body: { status, note },
    });
  },
  rejectReceipt(id: string, reason: string) {
    return apiRequest<{ order: AdminOrderDetail }>(`/admin/orders/${id}/receipt`, {
      method: "DELETE",
      body: { reason },
    });
  },
  updateTracking(id: string, trackingNumber: string, carrier: string) {
    return apiRequest<{ order: AdminOrderDetail }>(`/admin/orders/${id}/tracking`, {
      method: "PATCH",
      body: { trackingNumber, carrier },
    });
  },
  /**
   * Books the shipment with the courier the customer chose. This spends
   * Shipbubble wallet balance, which is why it's an explicit admin action
   * rather than something the payment webhook does.
   */
  bookShipment(id: string) {
    return apiRequest<{
      shipment: { shipbubbleOrderId: string; trackingUrl: string | null; status: string | null };
    }>(`/admin/orders/${id}/book-shipment`, { method: "POST" });
  },
};

export const adminShippingApi = {
  list() {
    return apiRequest<{ zones: AdminShippingZone[] }>("/admin/shipping-zones");
  },
  create(input: Record<string, unknown>) {
    return apiRequest<{ zone: AdminShippingZone }>("/admin/shipping-zones", {
      method: "POST",
      body: input,
    });
  },
  update(id: string, input: Record<string, unknown>) {
    return apiRequest<{ zone: AdminShippingZone }>(`/admin/shipping-zones/${id}`, {
      method: "PATCH",
      body: input,
    });
  },
  remove(id: string) {
    return apiRequest<void>(`/admin/shipping-zones/${id}`, { method: "DELETE" });
  },
};

export const adminUsersApi = {
  list(params: { role?: string; search?: string; page?: number; pageSize?: number } = {}) {
    return apiRequest<PaginatedResult<AdminUser>>(`/admin/users${buildQuery(params)}`);
  },
  updateStatus(id: string, status: AdminUser["status"]) {
    return apiRequest<{ user: AdminUser }>(`/admin/users/${id}/status`, {
      method: "PATCH",
      body: { status },
    });
  },
};

export const adminBlogApi = {
  list(params: { status?: "DRAFT" | "PUBLISHED"; page?: number; pageSize?: number } = {}) {
    return apiRequest<PaginatedResult<AdminBlogPost>>(`/admin/blog${buildQuery(params)}`);
  },
  getById(id: string) {
    return apiRequest<{ post: AdminBlogPost }>(`/admin/blog/${id}`);
  },
  create(input: Record<string, unknown>) {
    return apiRequest<{ post: AdminBlogPost }>("/admin/blog", { method: "POST", body: input });
  },
  update(id: string, input: Record<string, unknown>) {
    return apiRequest<{ post: AdminBlogPost }>(`/admin/blog/${id}`, { method: "PATCH", body: input });
  },
  remove(id: string) {
    return apiRequest<void>(`/admin/blog/${id}`, { method: "DELETE" });
  },
};

export const adminAuditLogApi = {
  list(params: { page?: number; pageSize?: number } = {}) {
    return apiRequest<PaginatedResult<AuditLogEntry>>(`/admin/audit-log${buildQuery(params)}`);
  },
};

export interface AdminOffer {
  id: string;
  headline: string;
  blurb: string;
  isActive: boolean;
  sortOrder: number;
  startsAt: string | null;
  endsAt: string | null;
  product: { id: string; slug: string; name: string; imageUrl: string | null; basePrice: string; compareAtPrice: string | null; currency: string };
  gifts: Array<{ name: string; imageUrl: string | null; description: string | null; productSlug: string | null }>;
  /** Raw stored values (ids), used to refill the edit form. */
  raw?: { productId: string; gifts: Array<{ productId?: string | null; name?: string | null; imageUrl?: string | null; description?: string | null }> };
}

export const adminOffersApi = {
  list() {
    return apiRequest<{ items: AdminOffer[] }>("/admin/offers");
  },
  createBulk(input: Record<string, unknown>) {
    return apiRequest<{ created: number; skipped: number }>("/admin/offers/bulk", { method: "POST", body: input });
  },
  getById(id: string) {
    return apiRequest<{ offer: AdminOffer }>(`/admin/offers/${id}`);
  },
  create(input: Record<string, unknown>) {
    return apiRequest<{ offer: AdminOffer }>("/admin/offers", { method: "POST", body: input });
  },
  update(id: string, input: Record<string, unknown>) {
    return apiRequest<{ offer: AdminOffer }>(`/admin/offers/${id}`, { method: "PATCH", body: input });
  },
  remove(id: string) {
    return apiRequest<void>(`/admin/offers/${id}`, { method: "DELETE" });
  },
};

export interface AnalyticsReport {
  days: number;
  visitors: number;
  pageViews: number;
  visitorsToday: number;
  daily: Array<{ date: string; visitors: number; pageViews: number }>;
  topViewed: Array<{ id: string; name: string; slug: string | null; imageUrl: string | null; views: number; visitors: number }>;
  topCarted: Array<{ id: string; name: string; slug: string | null; imageUrl: string | null; adds: number; visitors: number }>;
  topPages: Array<{ path: string; views: number }>;
  topReferrers: Array<{ referrer: string; visits: number }>;
  abandonedCarts: Array<{
    id: string;
    name: string;
    email: string;
    phone: string | null;
    items: Array<{ name: string; quantity: number; unitPrice: number }>;
    total: number;
    updatedAt: string;
  }>;
  guestAbandoned: { carts: number; value: number };
}

export const adminAnalyticsApi = {
  report(days: number) {
    return apiRequest<AnalyticsReport>(`/admin/analytics?days=${days}`);
  },
};

export type ProductRequestStatus = "NEW" | "SEARCHING" | "FOUND" | "UNAVAILABLE";

export interface AdminProductRequest {
  id: string;
  name: string;
  email: string;
  phone: string;
  productName: string;
  details: string | null;
  status: ProductRequestStatus;
  adminNote: string | null;
  notifiedAt: string | null;
  createdAt: string;
  linkedProduct: { id: string; name: string; slug: string; imageUrl: string | null } | null;
}

export const adminProductRequestsApi = {
  list(params: { status?: ProductRequestStatus; page?: number } = {}) {
    return apiRequest<PaginatedResult<AdminProductRequest> & { counts: Record<string, number> }>(
      `/admin/product-requests${buildQuery(params)}`,
    );
  },
  update(id: string, input: Record<string, unknown>) {
    return apiRequest<{ request: AdminProductRequest }>(`/admin/product-requests/${id}`, { method: "PATCH", body: input });
  },
  remove(id: string) {
    return apiRequest<void>(`/admin/product-requests/${id}`, { method: "DELETE" });
  },
};

export interface AdminFlashSale {
  id: string;
  name: string;
  isActive: boolean;
  startsAt: string;
  endsAt: string;
  state: "LIVE" | "SCHEDULED" | "ENDED" | "OFF";
  items: Array<{
    productId: string;
    name: string;
    slug: string | null;
    imageUrl: string | null;
    salePrice: number;
    originalPrice: number;
    applied: boolean;
  }>;
}

export const adminFlashSalesApi = {
  list() {
    return apiRequest<{ items: AdminFlashSale[] }>("/admin/flash-sales");
  },
  getById(id: string) {
    return apiRequest<{ sale: AdminFlashSale }>(`/admin/flash-sales/${id}`);
  },
  create(input: Record<string, unknown>) {
    return apiRequest<{ sale: AdminFlashSale }>("/admin/flash-sales", { method: "POST", body: input });
  },
  update(id: string, input: Record<string, unknown>) {
    return apiRequest<{ sale: AdminFlashSale }>(`/admin/flash-sales/${id}`, { method: "PUT", body: input });
  },
  remove(id: string) {
    return apiRequest<void>(`/admin/flash-sales/${id}`, { method: "DELETE" });
  },
};
