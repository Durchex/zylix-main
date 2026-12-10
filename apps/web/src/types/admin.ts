export interface AdminProductImage {
  id: string;
  url: string;
  altText: string | null;
  sortOrder: number;
}

export interface AdminProductVariant {
  id: string;
  sku: string;
  name: string;
  price: string;
  compareAtPrice: string | null;
  stockQuantity: number;
  isDefault: boolean;
}

export interface AdminProduct {
  id: string;
  slug: string;
  name: string;
  brand: string;
  description: string;
  sku: string;
  basePrice: string;
  compareAtPrice: string | null;
  currency: string;
  status: "DRAFT" | "ACTIVE" | "ARCHIVED";
  isFeatured: boolean;
  // Only meaningful when variants is empty — see the schema comment on
  // Product.stockQuantity.
  stockQuantity: number;
  // Parcel measurements used for courier quotes; null until measured.
  weightKg: number | null;
  lengthCm: number | null;
  widthCm: number | null;
  heightCm: number | null;
  avgRating: string;
  reviewCount: number;
  createdAt: string;
  updatedAt: string;
  images: AdminProductImage[];
  variants: AdminProductVariant[];
  category: { id: string; slug: string; name: string };
}

export interface AdminCategory {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  parentId: string | null;
  isActive: boolean;
  sortOrder: number;
  _count: { products: number };
}

export interface AdminBrand {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  logoUrl: string | null;
  isActive: boolean;
  sortOrder: number;
  _count: { products: number };
}

export type OrderStatus =
  | "PENDING"
  | "PAID"
  | "PROCESSING"
  | "SHIPPED"
  | "DELIVERED"
  | "CANCELLED"
  | "REFUNDED";

export interface AdminOrderSummary {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  total: string;
  currency: string;
  placedAt: string;
  receiptUploaded?: boolean;
  hasOffer?: boolean;
  user: { id: string; firstName: string; lastName: string; email: string } | null;
}

export interface AdminOrderItem {
  id: string;
  productNameSnapshot: string;
  skuSnapshot: string;
  unitPrice: string;
  quantity: number;
  subtotal: string;
  fulfillmentStatus: string;
  offerGifts?: Array<{ name: string; imageUrl: string | null; quantity: number }>;
}

export interface AdminOrderDetail extends AdminOrderSummary {
  subtotal: string;
  shippingFee: string;
  tax: string;
  trackingNumber: string | null;
  carrier: string | null;
  shippedAt: string | null;
  // Courier chosen by the customer at checkout. Present only when the order
  // was quoted through Shipbubble rather than the flat-rate fallback.
  courierName: string | null;
  courierId: string | null;
  serviceCode: string | null;
  shipbubbleRequestToken: string | null;
  // Set once the label is booked.
  shipbubbleOrderId: string | null;
  shipmentStatus: string | null;
  trackingUrl: string | null;
  receiptUrl: string | null;
  receiptUploadedAt: string | null;
  receiptRejectedNote: string | null;
  payments: Array<{ id: string; provider: string; status: string; amount: string }>;
  items: AdminOrderItem[];
  statusHistory: Array<{ id: string; status: OrderStatus; note: string | null; createdAt: string }>;
  shippingAddress: { fullName: string; line1: string; city: string; state: string } | null;
}

export interface AdminShippingZone {
  id: string;
  name: string;
  states: string[];
  fee: string;
  freeShippingThreshold: string | null;
  estimatedDaysMin: number;
  estimatedDaysMax: number;
  isDefault: boolean;
}

export interface AdminUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: "CUSTOMER" | "ADMIN";
  status: "ACTIVE" | "SUSPENDED" | "BANNED" | "PENDING_VERIFICATION";
  createdAt: string;
}

export interface AdminBlogPost {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  contentHtml: string;
  coverImageUrl: string | null;
  status: "DRAFT" | "PUBLISHED";
  publishedAt: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  author: { firstName: string; lastName: string };
}

export interface AuditLogEntry {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  actor: { firstName: string; lastName: string; email: string } | null;
}

export interface DashboardStats {
  totalOrders: number;
  totalRevenue: string;
  totalProducts: number;
  totalUsers: number;
  lowStockVariants: number;
  recentOrders: Array<{
    id: string;
    orderNumber: string;
    status: string;
    total: string;
    placedAt: string;
  }>;
}
