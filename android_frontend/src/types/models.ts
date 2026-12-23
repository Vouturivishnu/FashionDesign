export type AppRole = 'user' | 'tailor';

export type ActiveTab = 'home' | 'studio' | 'tryon' | 'advisor' | 'tailor';

export interface UserSession {
  uid: string;
  name: string;
  email: string;
  phone?: string;
}

export interface TailorAccount {
  uid: string;
  tailorId: string;
  name: string;
  shop: string;
  city: string;
  phone?: string;
  category: string;
  specialties: string[];
  eta: string;
  fee: string;
  bio: string;
  available: boolean;
  email: string;
}

export interface DesignColors {
  body: string;
  sleeves: string;
  collar: string;
  cuffs?: string;
  pockets?: string;
  [key: string]: string | undefined;
}

export interface SavedDesign {
  id: string;
  userId?: string;
  title: string;
  garment: string;
  fabric: string;
  colors: DesignColors;
  layers?: any[];
  placement?: Record<string, any>;
  thumb?: string;
  updatedAt?: string;
  updatedAtMs?: number;
}

export interface TailorDirectoryItem {
  id: string;
  ownerId?: string;
  name: string;
  shop: string;
  city: string;
  phone?: string;
  rating: string;
  reviews: number;
  category: string;
  specialties: string[];
  eta: string;
  fee: string;
  bio: string;
  available: boolean;
  isDefault?: boolean;
  isCustom?: boolean;
}

export interface OrderHistoryEntry {
  status: string;
  note?: string;
  by?: string;
  timestamp?: string;
}

export interface GarmentPricing {
  garmentBase: number;
  fabricAddon: number;
  artworkAddon: number;
  patternAddon: number;
  colorBlockAddon: number;
  fitAddon: number;
  designPrice: number;
  tailorFee: number;
  totalPrice: number;
  formattedDesignPrice: string;
  formattedTailorFee: string;
  formattedTotal: string;
}

export interface OrderItem {
  orderId: string;
  userId?: string;
  status: string;
  design: Partial<SavedDesign> & { pricing?: GarmentPricing };
  tailor: Partial<TailorDirectoryItem>;
  pricing?: GarmentPricing | null;
  fit: string;
  contact?: string;
  notes?: string;
  tailorNote?: string;
  statusHistory?: OrderHistoryEntry[];
  measurements?: {
    chest?: number;
    waist?: number;
    shoulder?: number;
    length?: number;
  };
  createdAt?: string;
  createdAtMs?: number;
}

export interface VtonItem {
  id: string;
  name: string;
  url: string;
  role: 'person' | 'garment' | 'output' | 'custom' | string;
  width?: number;
  height?: number;
  category?: string;
  photo_type?: string;
  transparent?: boolean;
}

export interface VtonBackendStatus {
  ready_for_inference: boolean;
  device: string;
  fast_model_ready?: boolean;
  fast_prewarm_status?: string;
}

export interface ColorSwatch {
  name: string;
  hex: string;
  reason: string;
}

export interface ColorAnalysis {
  skin_hex: string;
  season: string;
  depth: string;
  undertone: string;
  contrast: string;
  ita_degrees: number;
  face_detected?: boolean;
  top_colors: ColorSwatch[];
  bottom_colors: ColorSwatch[];
  avoid_colors: ColorSwatch[];
}
