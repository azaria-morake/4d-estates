export type HeroChatAction =
  | "show_more_options"
  | "whats_nearby"
  | "change_criteria"
  | "book_viewing"
  | "confirm_viewing"
  | "toggle_room"
  | "custom_query";

export type CohortRole = "home_seeker" | "realtor";

export type AnalyticsEventMap = {
  hero_chat_interact: {
    action: HeroChatAction;
    propertyId?: string;
    detail?: string;
  };
  cohort_tab_switch: {
    role: CohortRole;
    source?: "tab" | "cta";
  };
  evaluation_signup_submit: {
    role: CohortRole;
    locationOrCapacity: string;
    utmSource: string;
  };
};

declare global {
  interface Window {
    dataLayer?: Array<Record<string, unknown>>;
    gtag?: (
      command: "event",
      eventName: string,
      params?: Record<string, unknown>
    ) => void;
  }
}

export function getUtmSource(): string {
  if (typeof window === "undefined") return "direct";
  try {
    const params = new URLSearchParams(window.location.search);
    return params.get("utm_source")?.trim() || "direct";
  } catch {
    return "direct";
  }
}

export function trackEvent<K extends keyof AnalyticsEventMap>(
  eventName: K,
  payload: AnalyticsEventMap[K]
): void {
  if (typeof window === "undefined") return;

  const detail = {
    event: eventName,
    ...payload,
    timestamp: new Date().toISOString(),
  };

  if (Array.isArray(window.dataLayer)) {
    window.dataLayer.push(detail);
  }

  if (typeof window.gtag === "function") {
    window.gtag("event", eventName, payload as Record<string, unknown>);
  }

  window.dispatchEvent(new CustomEvent("4d:analytics", { detail }));

  if (process.env.NODE_ENV !== "production") {
    console.info("[4D Analytics]", detail);
  }
}
