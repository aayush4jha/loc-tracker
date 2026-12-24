export type SharingScope = "live" | "last_known" | "history";
export type SharingRequestStatus = "pending" | "accepted" | "rejected" | "cancelled" | "expired";
export type LocationAvailability = "live" | "buffering" | "gps_off" | "stale" | "unknown";
export type GeofenceShape = "circle" | "polygon";
export type GeofenceEventKind = "enter" | "exit" | "dwell";
export type SosStatus = "open" | "acknowledged" | "resolved" | "false_alarm";

export type UserRef = {
  id: string;
  display_name: string;
  avatar_url: string | null;
};

export type SharingRequest = {
  id: string;
  requester_id: string;
  grantor_id: string;
  scope: SharingScope;
  expires_in_s: number | null;
  note: string | null;
  status: SharingRequestStatus;
  responded_at: string | null;
  created_at: string;
  requester?: UserRef;
  grantor?: UserRef;
};

export type SharingPermission = {
  id: string;
  grantor_id: string;
  grantee_id: string;
  scope: SharingScope;
  granted_at: string;
  expires_at: string | null;
  revoked_at: string | null;
  revoked_by: string | null;
  reason: string | null;
  grantor?: UserRef;
  grantee?: UserRef;
};

export type CurrentLocationXY = {
  user_id: string;
  display_name: string;
  avatar_url: string | null;
  lat: number;
  lng: number;
  accuracy_m: number | null;
  speed_mps: number | null;
  heading_deg: number | null;
  battery_pct: number | null;
  availability: LocationAvailability;
  captured_at: string;
  updated_at: string;
};
