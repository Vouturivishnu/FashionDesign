import { GarmentPricing, TailorDirectoryItem } from '../types/models';

export const GARMENTS = [
  'Polo Shirt',
  'Hoodie',
  'Jacket',
  'Shirt',
  'T-Shirt',
  'Sweatshirt',
  "Women's Top",
  'Dress',
  'Jeans',
  'Trousers',
  'Skirt',
];

export const FABRICS = [
  'Pique Knit',
  'Cotton Twill',
  'Jersey',
  'Oxford',
  'Linen',
  'Denim',
  'Silk',
  'Wool',
  'Leather',
  'Poplin',
  'Rib Knit',
  'Interlock',
];

export const COLOR_PALETTE = [
  { name: 'Oatmeal', hex: '#D6CFC2' },
  { name: 'Jet Black', hex: '#14171C' },
  { name: 'Navy', hex: '#1E3A5F' },
  { name: 'Oxford Blue', hex: '#4B6B94' },
  { name: 'Forest Sage', hex: '#2E5A44' },
  { name: 'Burgundy', hex: '#7F1D1D' },
  { name: 'Rust Terracotta', hex: '#B84A39' },
  { name: 'Pure Ivory', hex: '#F4F1EA' },
  { name: 'Slate Charcoal', hex: '#475569' },
];

export const GARMENT_BASE_INR: Record<string, number> = {
  'T-Shirt': 799,
  'Polo Shirt': 1199,
  "Women's Top": 1299,
  Shirt: 1499,
  Skirt: 1599,
  Sweatshirt: 1699,
  Trousers: 1899,
  Hoodie: 1999,
  Jeans: 2199,
  Dress: 2999,
  Jacket: 3499,
};

export const FABRIC_ADDON_INR: Record<string, number> = {
  Jersey: 0,
  Interlock: 0,
  'Cotton Twill': 150,
  Poplin: 250,
  Oxford: 250,
  'Pique Knit': 300,
  'Rib Knit': 300,
  Linen: 450,
  Denim: 500,
  Silk: 1200,
  Wool: 1400,
  Leather: 2500,
};

export const ORDER_STAGES = [
  'Sent to Tailor',
  'Accepted / Designing Acknowledged',
  'Pattern Cutting',
  'Stitching in Progress',
  'Quality Check',
  'Ready / Dispatched',
];

export const SIZE_PRESETS: Record<string, { chest: number; waist: number; shoulder: number; length: number }> = {
  XS: { chest: 88, waist: 74, shoulder: 41, length: 67 },
  S: { chest: 93, waist: 79, shoulder: 43, length: 69 },
  M: { chest: 98, waist: 84, shoulder: 45, length: 71 },
  L: { chest: 104, waist: 90, shoulder: 47, length: 73 },
  XL: { chest: 112, waist: 98, shoulder: 49, length: 75 },
};

export const DEFAULT_TAILORS: TailorDirectoryItem[] = [
  { id: 'tlr_1', name: 'Aarav Verma', shop: 'Verma Bespoke Atelier', city: 'Mumbai', rating: '4.9', reviews: 142, category: 'Shirts', specialties: ['Polo Shirt', 'Shirt', 'T-Shirt'], eta: '4 days', fee: '₹899', available: true, isDefault: true, bio: 'Master cutter for spread-collar polos, Oxford shirts & custom pique knits.' },
  { id: 'tlr_2', name: 'Elena Rossi', shop: 'Milano Sartoria Direct', city: 'Milan / Global', rating: '5.0', reviews: 98, category: 'Couture', specialties: ['Dress', 'Skirt', "Women's Top"], eta: '5 days', fee: '₹1,499', available: true, isDefault: true, bio: 'Couture drape specialist for silk dresses, structured tops & tailored skirts.' },
  { id: 'tlr_3', name: 'Karthik Rao', shop: 'Urban Stitch Lab', city: 'Bengaluru', rating: '4.8', reviews: 116, category: 'Outerwear', specialties: ['Hoodie', 'Sweatshirt', 'Jacket'], eta: '4 days', fee: '₹1,199', available: true, isDefault: true, bio: 'Heavyweight fleece hoodies, bomber jackets & ribbed streetwear blocks.' },
  { id: 'tlr_4', name: 'Zain Siddiqui', shop: 'Heritage Selvedge Co.', city: 'New Delhi', rating: '4.8', reviews: 87, category: 'Denim', specialties: ['Jeans', 'Trousers'], eta: '3 days', fee: '₹1,099', available: true, isDefault: true, bio: 'Raw indigo selvedge denim & tapered pleated trousers with bar-tack stitching.' },
  { id: 'tlr_5', name: 'Meera Nair', shop: 'Atelier Silk & Linen', city: 'Chennai', rating: '4.9', reviews: 109, category: 'Shirts', specialties: ['Shirt', "Women's Top", 'Dress'], eta: '4 days', fee: '₹999', available: true, isDefault: true, bio: 'Breathable organic linen & mulberry silk garments finished with French seams.' },
  { id: 'tlr_6', name: 'Noah Vance', shop: 'Vance Outerwear Guild', city: 'Hyderabad', rating: '4.7', reviews: 74, category: 'Outerwear', specialties: ['Jacket', 'Leather', 'Hoodie'], eta: '6 days', fee: '₹1,699', available: true, isDefault: true, bio: 'Technical shell & full-grain leather jackets with YKK metal hardware.' },
];

export function formatINR(amount: number): string {
  return '₹' + Math.round(Number(amount) || 0).toLocaleString('en-IN');
}

export function parseFeeINR(feeStr?: string | number): number {
  if (typeof feeStr === 'number') return feeStr;
  const digits = String(feeStr || '').replace(/[^0-9]/g, '');
  return digits ? Number(digits) : 999;
}

export function calculateGarmentDesignPrice(opts: {
  garment?: string;
  fabric?: string;
  colors?: Record<string, string | undefined>;
  fit?: string;
  tailorFee?: string | number;
}): GarmentPricing {
  const garmentBase = GARMENT_BASE_INR[opts.garment || ''] ?? 1299;
  const fabricAddon = FABRIC_ADDON_INR[opts.fabric || ''] ?? 200;
  const distinctColors = new Set(
    Object.values(opts.colors || {})
      .filter(Boolean)
      .map(c => String(c).toUpperCase())
  );
  const colorBlockAddon = distinctColors.size > 1 ? 200 : 0;
  const fitAddon = opts.fit === 'Slim Tailored' ? 200 : opts.fit === 'Relaxed / Streetwear Boxy' ? 150 : 0;
  const designPrice = garmentBase + fabricAddon + colorBlockAddon + fitAddon;
  const tailorFee = opts.tailorFee ? parseFeeINR(opts.tailorFee) : 0;
  const totalPrice = designPrice + tailorFee;

  return {
    garmentBase,
    fabricAddon,
    artworkAddon: 0,
    patternAddon: 0,
    colorBlockAddon,
    fitAddon,
    designPrice,
    tailorFee,
    totalPrice,
    formattedDesignPrice: formatINR(designPrice),
    formattedTailorFee: formatINR(tailorFee),
    formattedTotal: formatINR(totalPrice),
  };
}
