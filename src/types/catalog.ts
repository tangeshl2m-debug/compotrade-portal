export interface Subcategory {
  slug: string;
  name: string;
  legacyIds: number[];
  description?: string;
}

export interface Category {
  slug: string;
  name: string;
  shortName: string;
  description: string;
  legacyIds: number[];
  icon: 'radar' | 'zap' | 'compass' | 'layers' | 'cpu' | 'microscope';
  highlightSpec: string;
  subcategories: Subcategory[];
}

export interface Vendor {
  slug: string;
  name: string;
  country?: string;
  specialization?: string;
  featured: boolean;
  legacyId?: number;
  categorySlugs: string[];
}

export type AvailabilityType = 'in_stock' | 'on_order';

export interface Product {
  slug: string;
  legacyId?: number;
  partNumber: string;
  title: string;
  categorySlug: string;
  subcategorySlug: string;
  vendorName: string;
  availabilityType: AvailabilityType;
  stockCount?: number;
  moq?: number;
  packMultiple?: number;
  leadTime?: string;
  honestSign?: boolean;
  summary: string;
  specs: Record<string, string>;
  datasheetUrl?: string;
  imageUrl?: string;
  featured?: boolean;
  sourceUrl?: string;
}

export interface NewsItem {
  id: string;
  date: string; // ISO YYYY-MM-DD
  displayDate: string;
  title: string;
  tag: string;
  summary: string;
  body: string[];
  relatedVendor?: string;
  relatedCategorySlug?: string;
  externalPdfUrl?: string;
  sourceUrl?: string;
}

export interface RfqItem {
  id: string;
  partNumber: string;
  clientPartNumber?: string;
  title: string;
  vendorName: string;
  quantity: number;
  moq?: number;
  productSlug?: string;
  isCustom?: boolean;
}

export type OrderStatus = 'new' | 'in_progress' | 'quoted' | 'completed' | 'cancelled';

export interface OrderRequest {
  id: string;
  type: 'rfq' | 'contact';
  createdAt: string; // ISO string
  status: OrderStatus;
  organization: string;
  inn?: string;
  contact: string;
  phone: string;
  email?: string;
  comment?: string;
  allowAnalogs: boolean;
  items: RfqItem[];
  managerNote?: string;
}
