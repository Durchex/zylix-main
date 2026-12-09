export interface OfferGift {
  name: string;
  imageUrl: string | null;
  description: string | null;
  productSlug: string | null;
}

export interface SpecialOfferView {
  id: string;
  headline: string;
  blurb: string;
  isActive: boolean;
  sortOrder: number;
  startsAt: string | null;
  endsAt: string | null;
  product: {
    id: string;
    slug: string;
    name: string;
    imageUrl: string | null;
    basePrice: string;
    compareAtPrice: string | null;
    currency: string;
  };
  gifts: OfferGift[];
}
