export type CapacityTier = "solo" | "team" | "brokerage";
export type ArtifactStatus = "draft" | "co_tagging" | "live" | "archived";
export type AssetType = "image" | "floorplan" | "text_spec";
export type IntroStatus = "pending" | "confirmed" | "rescheduled" | "completed";

export interface TimeWindow {
  start: string;
  end: string;
  enabled: boolean;
  label?: string | null;
}

export interface AvailabilityRules {
  weekly: Record<string, TimeWindow[]>;
  min_notice_hours: number;
  buffer_minutes: number;
  blocked_dates: string[];
  notify_email: boolean;
  notify_whatsapp: boolean;
}

export interface RealtorProfile {
  id: string;
  full_name: string;
  agency_name: string;
  email: string;
  phone: string;
  capacity_tier: CapacityTier;
  capacity_limit: number;
  capacity_label: string;
  availability_rules: AvailabilityRules;
  created_at: string;
}

export interface ArtifactAsset {
  id: string;
  artifact_id: string;
  asset_type: AssetType;
  filename: string;
  storage_url: string;
  mime_type?: string | null;
  file_size_bytes: number;
  width?: number | null;
  height?: number | null;
  room_category: string;
  ai_suggested_tags: string[];
  confirmed_tags: string[];
  natural_description: string;
  metrics_context: string;
  raw_text: string;
  is_confirmed: boolean;
  sort_order: number;
  created_at: string;
}

export interface ArtifactSummary {
  id: string;
  realtor_id: string;
  title: string;
  suburb: string;
  internal_address: string;
  price_zar: number;
  beds: number;
  baths: number;
  size_sqm: number | null;
  status: ArtifactStatus;
  rights_confirmed: boolean;
  total_assets: number;
  confirmed_assets: number;
  introductions_count: number;
  cover_url: string | null;
  highlight_tags: string[];
  created_at: string;
  updated_at: string;
}

export interface ArtifactDetail extends ArtifactSummary {
  assets: ArtifactAsset[];
}

export interface PriorityAssetThumb {
  id: string;
  room_category: string;
  storage_url: string;
  label: string;
}

export interface Introduction {
  id: string;
  artifact_id: string | null;
  realtor_id: string;
  buyer_name: string;
  buyer_email: string;
  buyer_phone: string;
  requested_slot: string;
  buyer_raw_desire: string;
  priority_features: string[];
  priority_assets: PriorityAssetThumb[];
  status: IntroStatus;
  artifact_title: string;
  artifact_suburb: string;
  artifact_price_zar: number;
  artifact_cover_url: string | null;
  created_at: string;
}

export interface StorageStats {
  used_bytes: number;
  cap_bytes: number;
  max_image_bytes: number;
  max_floorplan_bytes: number;
  max_photos_per_artifact: number;
  max_floorplans_per_artifact: number;
}

export interface SettingsPayload {
  realtor: RealtorProfile;
  active_artifacts: number;
  live_artifacts: number;
  capacity_limit: number;
  storage: StorageStats;
}

export const ROOM_CATEGORY_OPTIONS = [
  { value: "bathroom", label: "Bathroom (Primary)" },
  { value: "kitchen", label: "Kitchen" },
  { value: "living_room", label: "Living Room" },
  { value: "bedroom", label: "Bedroom" },
  { value: "exterior", label: "Exterior" },
  { value: "courtyard", label: "Courtyard / Garden" },
  { value: "floorplan", label: "Floorplan" },
  { value: "text_spec", label: "Text Spec" },
  { value: "general", label: "General Space" },
];

export const MEDIA_LIMITS = {
  maxImageBytes: 8 * 1024 * 1024,
  maxFloorplanBytes: 5 * 1024 * 1024,
  maxPhotosPerArtifact: 15,
  maxFloorplansPerArtifact: 2,
  storageCapBytes: 15 * 1024 * 1024 * 1024,
};

export function formatZar(amount: number): string {
  return `R${Math.round(amount).toLocaleString("en-ZA").replace(/\s/g, ",")}`;
}

export function formatBytes(bytes: number): string {
  if (bytes <= 0) return "0 KB";
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}
