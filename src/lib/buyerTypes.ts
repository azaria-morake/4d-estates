export type ViewingStatus = "pending" | "confirmed" | "rescheduled" | "completed";

export interface BuyerProfile {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  preferred_suburbs: string[];
  budget_min_zar: number | null;
  budget_max_zar: number | null;
  min_beds: number;
  min_baths: number;
  non_negotiables: string[];
  notify_whatsapp: boolean;
  notify_email: boolean;
  notify_sms: boolean;
  created_at: string;
}

export interface PriorityRoomShot {
  id: string;
  room_category: string;
  label: string;
  caption: string;
  storage_url: string;
  mime_type?: string | null;
}

export interface MatchedArtifactCard {
  artifact_id: string;
  title: string;
  suburb: string;
  price_zar: number;
  beds: number;
  baths: number;
  size_sqm: number | null;
  match_score: number;
  match_reason: string;
  tags: string[];
  priority_rooms: PriorityRoomShot[];
  exterior_url: string | null;
  floorplan_url: string | null;
  agency_name: string;
  realtor_name: string;
}

export interface BuyerConversation {
  id: string;
  buyer_id: string;
  title: string;
  message_count: number;
  created_at: string;
  updated_at: string;
}

export interface BuyerMessage {
  id: string;
  conversation_id: string;
  role: "user" | "assistant";
  content: string;
  matched_cards: MatchedArtifactCard[];
  follow_ups: string[];
  created_at: string;
}

export interface BuyerChatRun {
  id: string;
  conversation_id: string;
  user_message_id: string;
  assistant_message_id: string | null;
  pinned_artifact_id: string | null;
  status: "running" | "completed" | "failed";
  phase: string;
  thought_text: string;
  partial_reply: string;
  error_message: string | null;
  created_at: string;
  updated_at: string;
}

export interface BuyerConversationState {
  conversation: BuyerConversation;
  messages: BuyerMessage[];
  active_run: BuyerChatRun | null;
  can_send: boolean;
  pending_retry_message_id: string | null;
}

export interface SavedArtifact {
  id: string;
  buyer_id: string;
  artifact_id: string;
  title: string;
  suburb: string;
  price_zar: number;
  beds: number;
  baths: number;
  size_sqm: number | null;
  match_reason: string;
  match_score: number;
  priority_asset_url: string | null;
  highlight_tags: string[];
  viewing_status: ViewingStatus | null;
  viewing_slot: string | null;
  created_at: string;
}

export interface BuyerViewing {
  id: string;
  artifact_id: string | null;
  artifact_title: string;
  artifact_suburb: string;
  artifact_price_zar: number;
  artifact_beds: number;
  artifact_baths: number;
  artifact_size_sqm: number | null;
  artifact_cover_url: string | null;
  // null until realtor confirms viewing
  internal_address: string | null;
  requested_slot: string;
  buyer_raw_desire: string;
  priority_features: string[];
  status: ViewingStatus;
  realtor_name: string;
  agency_name: string;
  created_at: string;
}

export interface ArtifactAvailability {
  artifact_id: string;
  realtor_name: string;
  agency_name: string;
  weekly: Record<string, Array<{ start: string; end: string; enabled?: boolean }>>;
  blocked_dates: string[];
  min_notice_hours: number;
}

export interface BuyerSettingsPayload {
  buyer: BuyerProfile;
  conversation_count: number;
  saved_count: number;
  viewing_count: number;
}

export function formatZar(amount: number): string {
  return `R${Math.round(amount).toLocaleString("en-ZA").replace(/\s/g, ",")}`;
}
