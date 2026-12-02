export type AccountRole = 'passenger' | 'driver' | 'admin';

export interface ApiUser {
  id: number;
  name: string;
  phone: string;
  email: string | null;
  role: AccountRole;
  municipality?: string | null;
  // Small image data URL, or null when no photo is saved.
  avatar?: string | null;
}

export interface AuthPayload {
  mode: 'login' | 'register';
  role: 'passenger' | 'driver';
  name: string;
  phone: string;
  email: string;
  password: string;
  plateNumber: string;
  bodyNumber: string;
  licenseNumber: string;
  // Drivers only: which valid government ID they upload (src/services/validIds.ts) and their franchise town.
  idType: string;
  franchiseTown: string;
  municipality?: string;
  // Drivers only: resized photo of their valid ID (data URL) and vehicle type.
  idPhoto?: string;
  vehicleType?: string;
  // Sign-up only: the user ticked the Terms of Use and Privacy Notice box.
  acceptTerms?: boolean;
}

export interface RideRequest {
  pickup: string;
  destination: string;
  pickupPosition?: { lat: number; lng: number } | null;
  destinationPosition?: { lat: number; lng: number } | null;
  municipality: string;
  destinationMunicipality?: string | null;
  rideType: string;
  discount: string;
  note?: string;
  quotedFare?: number | null;
}

export interface FareEstimate {
  currency: string;
  distance_km: number;
  distance_method: string;
  is_intertown: boolean;
  ride_type: string;
  discount: string;
  base_fare: number;
  included_km: number;
  billable_km: number;
  per_km_rate: number;
  distance_fare: number;
  special_trip_multiplier: number;
  multiplier_amount: number;
  subtotal: number;
  discount_percent: number;
  discount_amount: number;
  total_before_rounding: number;
  rounding_adjustment: number;
  total: number;
  is_placeholder: boolean;
  no_surge_pricing: boolean;
  municipality: string;
  destination_municipality: string;
}

export interface FareEstimateRequest {
  pickupPosition: { lat: number; lng: number };
  destinationPosition: { lat: number; lng: number };
  rideType: string;
  discount: string;
  municipality?: string | null;
  destinationMunicipality?: string | null;
}

export interface ApiRide {
  id: number;
  passenger_id: number;
  driver_id: number | null;
  pickup_label: string;
  destination_label: string;
  municipality: string;
  destination_municipality?: string | null;
  ride_type: string;
  estimated_fare: number | null;
  final_fare: number | null;
  fare_distance_km: number | null;
  fare_breakdown?: FareEstimate | null;
  distance_km: string | null;
  status: string;
  requested_at: string;
  passenger_name?: string;
  pickup?: string;
  destination?: string;
  date?: string;
  driver_name?: string | null;
  driver_phone?: string | null;
  plate_number?: string | null;
  body_number?: string | null;
  // The driver's franchise town and that town's tricycle color, once a driver accepts.
  franchise_town?: string | null;
  tricycle_color?: string | null;
  // Driver ride lists only: distance from this driver to the pickup, and whether
  // the request is being offered driver by driver or is open to everyone.
  pickup_distance_km?: number | null;
  dispatch_phase?: 'offer' | 'open';
  // Why the town rules let this driver take it: their franchise town, or on the way back to it.
  dispatch_role?: DispatchRole;
}

export type DispatchRole = 'local' | 'way_back';

export interface TrackingPoint { lat: number; lng: number; heading: number | null; accuracy?: number | null; last_seen_at?: string; stale?: boolean }
export interface TrackingSnapshot {
  id: number;
  status: string;
  municipality: string;
  destination_municipality: string | null;
  estimated_fare: number | null;
  final_fare: number | null;
  fare_distance_km: number | null;
  fare_breakdown: FareEstimate | null;
  pickup: { label: string; lat: number | null; lng: number | null };
  destination: { label: string; lat: number | null; lng: number | null };
  driver: { id: number; name: string; phone: string; plate_number: string; body_number: string; franchise_town: string | null; tricycle_color: string | null } | null;
  position: TrackingPoint | null;
  stale: boolean;
  eta_minutes: number | null;
  distance_remaining_km: number | null;
  route: { type: 'LineString'; coordinates: [number, number][] } | null;
  route_fallback: boolean | null;
}

export interface SosEvent { id: number; ride_id: number | null; user_id: number; role: string; latitude: number | null; longitude: number | null; status: 'active' | 'resolved'; note: string | null; created_at: string; resolved_at: string | null; full_name?: string; phone?: string; municipality?: string; user_municipality?: string | null; pickup_label?: string; destination_label?: string; driver_name?: string; plate_number?: string }
export interface EmergencyContact { id: number; municipality: string; service: string; label: string; phone: string | null; is_placeholder: number }

export class ApiError extends Error {
  status: number;
  details: Record<string, string>;
  estimate?: FareEstimate;

  constructor(message: string, status: number, details: Record<string, string> = {}, estimate?: FareEstimate) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
    this.estimate = estimate;
  }
}

// '/api' goes through the dev server's proxy (vite.config.ts), so it works from
// localhost and from this computer's Wi-Fi address alike.
const API_BASE = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '');
const TOKEN_KEY = 'pasakja_auth_token';
let authToken = typeof localStorage === 'undefined' ? '' : localStorage.getItem(TOKEN_KEY) || '';

function storeAuthToken(token: string) {
  authToken = token;
  if (typeof localStorage !== 'undefined') {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  if (authToken) headers.set('Authorization', `Bearer ${authToken}`);

  let response: Response;
  try {
    response = await fetch(`${API_BASE}/${path.replace(/^\//, '')}`, {
      ...init,
      headers,
      // Same-site cookies must go along: free hosts such as InfinityFree answer requests without
      // their browser-check cookie with a check page instead of passing them to PASAKJA.
      // Sign-in itself uses the bearer token, not cookies.
      credentials: 'same-origin',
    });
  } catch {
    throw new ApiError('Could not connect to PASAKJA. Check your internet connection, then try again.', 0);
  }

  const parsed = await response.json().then(value => value, () => null) as ({
    error?: string;
    details?: Record<string, string>;
    estimate?: FareEstimate;
  } & T) | null;
  // Anything that isn't PASAKJA's JSON (a host's check or error page) must not pass as success.
  if (parsed === null && response.status !== 204) {
    throw new ApiError('PASAKJA got an unexpected reply from the server. Reload the page and try again.', response.status || 0);
  }
  const result = (parsed ?? {}) as { error?: string; details?: Record<string, string>; estimate?: FareEstimate } & T;
  if (response.status === 401 && authToken && !path.startsWith('auth/login') && !path.startsWith('auth/register')) {
    storeAuthToken('');
    if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('pasakja:auth-expired'));
  }
  if (!response.ok) throw new ApiError(result.error || 'The request failed.', response.status, result.details || {}, result.estimate);
  return result;
}

export async function authenticate(payload: AuthPayload): Promise<ApiUser> {
  const result = await request<{ user: ApiUser; token: string }>(`auth/${payload.mode}`, {
    method: 'POST',
    body: JSON.stringify(payload.mode === 'login'
      ? { identifier: payload.phone, password: payload.password }
      : payload),
  });
  storeAuthToken(result.token);
  return result.user;
}

export async function getCurrentUser(): Promise<ApiUser | null> {
  if (!authToken) return null;
  const result = await request<{ user: ApiUser | null }>('auth/me');
  return result.user;
}

export async function signOut(): Promise<void> {
  try {
    if (authToken) await request<{ ok: true }>('auth/logout', { method: 'POST', body: '{}' });
  } finally {
    storeAuthToken('');
  }
}

export async function estimateFare(ride: FareEstimateRequest): Promise<FareEstimate> {
  const result = await request<{ estimate: FareEstimate }>('fares/estimate', {
    method: 'POST',
    body: JSON.stringify(ride),
  });
  return result.estimate;
}

export async function createRide(ride: RideRequest): Promise<{ id: number; status: string; municipality?: string; estimated_fare?: number; fare_distance_km?: number; fare_breakdown?: FareEstimate }> {
  const result = await request<{ ride: { id: number; status: string; municipality?: string; estimated_fare?: number; fare_distance_km?: number; fare_breakdown?: FareEstimate } }>('rides', {
    method: 'POST',
    body: JSON.stringify(ride),
  });
  return result.ride;
}

export function rideFare(ride: { estimated_fare?: number | null; final_fare?: number | null }): number | null {
  return ride.final_fare ?? ride.estimated_fare ?? null;
}

export async function getRides(): Promise<ApiRide[]> {
  const result = await request<{ rides: ApiRide[] }>('rides');
  return result.rides.map(ride => ({
    ...ride,
    pickup: ride.pickup_label,
    destination: ride.destination_label,
    date: ride.requested_at,
  }));
}

export async function getRide(rideId: number): Promise<ApiRide> {
  const result = await request<{ ride: ApiRide }>(`rides/${rideId}`);
  return result.ride;
}

export async function acceptRide(rideId: number): Promise<void> {
  await request(`rides/${rideId}/accept`, { method: 'POST', body: '{}' });
}

export async function declineRide(rideId: number): Promise<void> {
  await request(`rides/${rideId}/decline`, { method: 'POST', body: '{}' });
}

export async function updateRideStatus(rideId: number, status: 'arriving' | 'in_progress' | 'completed'): Promise<void> {
  await request(`rides/${rideId}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
}

export async function cancelRide(rideId: number): Promise<void> {
  await request(`rides/${rideId}/cancel`, { method: 'POST', body: '{}' });
}

export async function rateRide(rideId: number, stars: number, comment: string): Promise<void> {
  await request(`rides/${rideId}/rating`, { method: 'POST', body: JSON.stringify({ stars, comment }) });
}

export async function sendDriverLocation(point: { lat: number; lng: number; heading?: number | null; accuracy?: number | null }): Promise<void> {
  await request('driver/location', { method: 'POST', body: JSON.stringify(point) });
}

export interface DriverProfile { id: number; full_name: string; plate_number: string; body_number: string; license_number: string | null; id_type: string | null; franchise_town: string | null; tricycle_color: string | null; vehicle_type: string | null; has_id_photo: boolean; id_photo_uploaded_at: string | null; verification_status: string; total_rides: number; rides_today: number; earnings_today: number; rides_week: number; earnings_week: number; rides_month: number; earnings_month: number; earnings_total: number; rating: number }

export async function getDriverProfile(): Promise<DriverProfile> {
  const result = await request<{ profile: Omit<DriverProfile, 'has_id_photo'> & { has_id_photo: number | string | boolean } }>('driver/profile');
  return { ...result.profile, has_id_photo: Boolean(Number(result.profile.has_id_photo)) };
}

export async function uploadDriverIdPhoto(image: string, idType: string): Promise<void> {
  await request('driver/id-photo', { method: 'PUT', body: JSON.stringify({ image, idType }) });
}

export async function getRideTracking(rideId: number): Promise<TrackingSnapshot> {
  const result = await request<{ ride: TrackingSnapshot }>(`rides/${rideId}/tracking`);
  return result.ride;
}

export async function getRoute(from: { lat: number; lng: number }, to: { lat: number; lng: number }): Promise<{ route: TrackingSnapshot['route']; distance_km: number; eta_minutes: number; fallback: boolean; distance_method: string }> {
  const query = new URLSearchParams({ from: `${from.lat},${from.lng}`, to: `${to.lat},${to.lng}` });
  return request(`routes?${query.toString()}`);
}

export async function createSos(payload: { rideId?: number | null; lat?: number | null; lng?: number | null }): Promise<{ event: { id: number; status: string; ride_id: number | null }; ride: { municipality: string; status: string; driver: { full_name: string; plate_number: string; body_number: string } | null } | null }> {
  return request('sos', { method: 'POST', body: JSON.stringify({ ride_id: payload.rideId, lat: payload.lat, lng: payload.lng }) });
}

export async function resolveSos(sosId: number): Promise<void> {
  await request(`sos/${sosId}/resolve`, { method: 'POST', body: '{}' });
}

export async function getEmergencyContacts(municipality: string): Promise<EmergencyContact[]> {
  const result = await request<{ contacts: EmergencyContact[] }>(`emergency-contacts?municipality=${encodeURIComponent(municipality)}`);
  return result.contacts;
}

export async function createTripShare(rideId: number): Promise<string> {
  const result = await request<{ token: string }>(`rides/${rideId}/share`, { method: 'POST', body: '{}' });
  return result.token;
}

export async function revokeTripShare(rideId: number): Promise<void> {
  await request(`rides/${rideId}/share/revoke`, { method: 'POST', body: '{}' });
}

export interface PublicTripInfo { status: string; municipality: string | null; pickup: string; destination: string; driver: { name: string; plate_number: string; franchise_town: string | null; tricycle_color: string | null } | null; position: { lat: number; lng: number; heading: number | null } | null; stale: boolean }

export async function getPublicTrip(token: string): Promise<PublicTripInfo> {
  const result = await request<{ trip: PublicTripInfo }>(`trip/${encodeURIComponent(token)}`);
  return result.trip;
}

export async function getAdminSos(): Promise<SosEvent[]> {
  const result = await request<{ events: SosEvent[] }>('admin/sos');
  return result.events;
}

export interface AdminSummary { total_drivers: number; total_passengers: number; active_rides: number; completed_today: number; status_today: { completed: number; cancelled: number; in_progress: number }; by_municipality: { name: string; rides: number; drivers: number }[] }
export async function getAdminSummary(): Promise<AdminSummary> {
  const result = await request<{ summary: AdminSummary }>('admin/summary');
  return result.summary;
}

export async function updateEmergencyContact(contactId: number, phone: string): Promise<void> {
  await request(`admin/emergency-contacts/${contactId}`, { method: 'PATCH', body: JSON.stringify({ phone }) });
}

export interface AdminDriver { id: number; full_name: string; phone: string; plate_number: string; body_number: string; license_number: string | null; id_type: string | null; franchise_town: string | null; tricycle_color: string | null; vehicle_type: string | null; has_id_photo: boolean; id_photo_uploaded_at: string | null; verification_status: string; last_seen_at: string | null }

export async function getAdminDrivers(): Promise<AdminDriver[]> {
  const result = await request<{ drivers: AdminDriver[] }>('admin/drivers');
  return result.drivers;
}

// The ID photo is personal data: only admins can load it, one driver at a time, and each view is logged.
export async function getDriverIdPhoto(driverId: number): Promise<{ photo: string; uploaded_at: string | null }> {
  return request(`admin/drivers/${driverId}/id-photo`);
}

export async function verifyDriver(driverId: number, verification_status: 'verified' | 'rejected' | 'pending'): Promise<void> {
  await request(`admin/drivers/${driverId}`, { method: 'PATCH', body: JSON.stringify({ verification_status }) });
}

// ---- Admin: passenger and driver accounts
export interface AdminAccount {
  id: number;
  name: string;
  phone: string;
  email: string | null;
  role: 'passenger' | 'driver';
  municipality: string | null;
  status: 'active' | 'suspended';
  suspended_at: string | null;
  suspension_reason: string | null;
  // Driver approval status; null for passengers.
  driver_status: string | null;
  completed_rides: number;
  created_at: string;
}

export async function getAdminAccounts(): Promise<AdminAccount[]> {
  const result = await request<{ accounts: AdminAccount[] }>('admin/accounts');
  return result.accounts;
}

export async function suspendAccount(accountId: number, reason: string): Promise<AdminAccount> {
  const result = await request<{ account: AdminAccount }>(`admin/accounts/${accountId}/suspend`, { method: 'POST', body: JSON.stringify({ reason }) });
  return result.account;
}

export async function reactivateAccount(accountId: number): Promise<AdminAccount> {
  const result = await request<{ account: AdminAccount }>(`admin/accounts/${accountId}/reactivate`, { method: 'POST' });
  return result.account;
}

// ---- Account: forgot password, change password, profile photo

export async function requestPasswordReset(identifier: string): Promise<string> {
  const result = await request<{ message: string }>('auth/forgot', { method: 'POST', body: JSON.stringify({ identifier }) });
  return result.message;
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  await request('auth/password', { method: 'POST', body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }) });
}

export interface ProfileUpdate {
  name: string;
  phone: string;
  email: string;
  // Left out for admins, whose profile has no home town.
  municipality?: string;
  // Needed only when the phone number or email changes.
  currentPassword?: string;
}

// reviewRequired: an approved driver changed their name and is back in the admin review queue.
export async function updateProfile(input: ProfileUpdate): Promise<{ user: ApiUser; reviewRequired: boolean }> {
  const result = await request<{ user: ApiUser; review_required?: boolean }>('me', {
    method: 'PATCH',
    body: JSON.stringify({
      name: input.name,
      phone: input.phone,
      email: input.email,
      ...(input.municipality === undefined ? {} : { municipality: input.municipality }),
      current_password: input.currentPassword ?? '',
    }),
  });
  return { user: result.user, reviewRequired: Boolean(result.review_required) };
}

// ---- Phone notifications (Web Push); see services/push.ts
export async function getPushConfig(): Promise<{ enabled: boolean; public_key: string | null }> {
  return request<{ enabled: boolean; public_key: string | null }>('push/config');
}

export async function savePushSubscription(subscription: PushSubscriptionJSON): Promise<void> {
  await request('push/subscription', { method: 'PUT', body: JSON.stringify(subscription) });
}

export async function deletePushSubscription(endpoint: string): Promise<void> {
  await request('push/subscription', { method: 'DELETE', body: JSON.stringify({ endpoint }) });
}

export async function sendTestPush(): Promise<{ devices: number; sent: number }> {
  return request<{ devices: number; sent: number }>('push/test', { method: 'POST', body: '{}' });
}

// Erases the account's personal details and signs out everywhere (passengers and drivers only).
export async function deleteAccount(password: string): Promise<void> {
  await request('me', { method: 'DELETE', body: JSON.stringify({ password }) });
  storeAuthToken('');
}

export async function saveAvatar(image: string): Promise<string> {
  const result = await request<{ avatar: string }>('me/avatar', { method: 'PUT', body: JSON.stringify({ image }) });
  return result.avatar;
}

export async function removeAvatar(): Promise<void> {
  await request('me/avatar', { method: 'DELETE' });
}

// ---- Alerts

export type AlertType = 'community' | 'weather' | 'market' | 'fiesta' | 'port';
export interface AlertItem {
  key: string;
  kind: 'community' | 'notification';
  type: string;
  title: string;
  message: string;
  municipality: string | null;
  reference_id: number | null;
  created_at: string;
}
export interface CommunityAlert { id: number; municipality: string | null; type: AlertType; title: string; message: string; created_at: string; author: string | null }

export async function getAlerts(): Promise<{ items: AlertItem[]; municipality: string | null }> {
  return request<{ items: AlertItem[]; municipality: string | null }>('alerts');
}

export async function getAdminAlerts(): Promise<CommunityAlert[]> {
  const result = await request<{ alerts: CommunityAlert[] }>('admin/alerts');
  return result.alerts;
}

export async function publishAlert(alert: { municipality: string; type: AlertType; title: string; message: string }): Promise<CommunityAlert> {
  const result = await request<{ alert: CommunityAlert }>('admin/alerts', { method: 'POST', body: JSON.stringify(alert) });
  return result.alert;
}

export async function removeAlert(alertId: number): Promise<void> {
  await request(`admin/alerts/${alertId}`, { method: 'DELETE' });
}

// ---- Admin: password reset requests

export interface PasswordResetRequest { id: number; user_id: number; full_name: string; phone: string; email: string | null; role: AccountRole; requested_at: string }

export async function getPasswordResets(): Promise<PasswordResetRequest[]> {
  const result = await request<{ requests: PasswordResetRequest[] }>('admin/password-resets');
  return result.requests;
}

export async function answerPasswordReset(requestId: number, action: 'resolve' | 'dismiss'): Promise<{ temporary_password: string | null; user: { name: string; phone: string } }> {
  return request(`admin/password-resets/${requestId}/${action}`, { method: 'POST', body: '{}' });
}

// ---- Admin: fares

export interface MunicipalityFare { municipality: string; base_fare: number; included_km: number; per_km_rate: number; special_trip_multiplier: number; is_placeholder: boolean; updated_at: string }
export interface IntertownFare { origin: string; destination: string; fixed_fare: number; is_placeholder: boolean; updated_at: string }
export interface AdminFares { municipalities: MunicipalityFare[]; intertown: IntertownFare[]; discounts: { student: number; senior: number; pwd: number } }

export async function getAdminFares(): Promise<AdminFares> {
  return request<AdminFares>('admin/fares');
}

export async function saveMunicipalityFare(municipality: string, rule: Pick<MunicipalityFare, 'base_fare' | 'included_km' | 'per_km_rate' | 'special_trip_multiplier'>): Promise<AdminFares> {
  return request<AdminFares>(`admin/fares/municipalities/${encodeURIComponent(municipality)}`, { method: 'PUT', body: JSON.stringify(rule) });
}

export async function saveIntertownFare(origin: string, destination: string, fixedFare: number): Promise<AdminFares> {
  return request<AdminFares>('admin/fares/intertown', { method: 'PUT', body: JSON.stringify({ origin, destination, fixed_fare: fixedFare }) });
}

export async function saveDiscounts(discounts: AdminFares['discounts']): Promise<AdminFares> {
  return request<AdminFares>('admin/fares/discounts', { method: 'PUT', body: JSON.stringify(discounts) });
}

// ---- Town franchise rules: each town's tricycle color and the way-back window (docs/TOWN_RULES.md)

export interface TownRules {
  towns: { municipality: string; tricycle_color: string | null; updated_at: string | null }[];
  colors: string[];
  return_window_minutes: number;
  return_window_max: number;
}

export async function getTownRules(): Promise<TownRules> {
  return request<TownRules>('towns');
}

export async function saveTownSettings(settings: { colors?: Record<string, string | null>; return_window_minutes?: number }): Promise<TownRules> {
  return request<TownRules>('admin/towns', { method: 'PUT', body: JSON.stringify(settings) });
}

export async function setDriverFranchiseTown(driverId: number, franchiseTown: string): Promise<void> {
  await request(`admin/drivers/${driverId}/town`, { method: 'PUT', body: JSON.stringify({ franchise_town: franchiseTown }) });
}

// ---- Place names for map pins

export async function lookupPlaceName(point: { lat: number; lng: number }): Promise<string | null> {
  const path = `places/reverse?lat=${point.lat.toFixed(5)}&lng=${point.lng.toFixed(5)}`;
  const first = await request<{ label: string | null; retry?: boolean }>(path);
  if (first.label || !first.retry) return first.label;
  // OpenStreetMap was busy or slow: wait a moment and try once more.
  await new Promise(resolve => setTimeout(resolve, 1500));
  return (await request<{ label: string | null }>(path)).label;
}
