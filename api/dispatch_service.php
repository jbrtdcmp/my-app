<?php
declare(strict_types=1);

// Ride dispatch: town franchise rules, then Haversine-based nearest-driver
// matching with queue fairness. See docs/DISPATCH_ALGORITHM.md and docs/TOWN_RULES.md.
//
// 0. Town rules. Each tricycle runs under one municipality's franchise. A driver
//    may take a ride when the pickup is in their franchise town ('local'), or
//    on the way back: their last trip ended in the pickup town no more than the
//    return window ago (45 minutes by default, set by the admin) and this
//    passenger is going all the way to the driver's franchise town ('way_back').
//    Nobody else sees the request.
// 1. Candidates are verified drivers who are online (location sent in the last
//    DISPATCH_ONLINE_SECONDS), free (no active ride), allowed by the town rules
//    and within DISPATCH_RADIUS_KM of the pickup, minus anyone who declined.
// 2. Local drivers come before way-back drivers. Then candidates are ranked by
//    Haversine distance to the pickup in bands of DISPATCH_TIE_BAND_KM. Inside a
//    band, the driver who has waited longest since their last completed ride
//    goes first, like a tricycle terminal queue (pila).
// 3. The ride is offered to the top driver first, then opens to one more
//    driver every DISPATCH_OFFER_SECONDS. A decline moves the next driver up.
// 4. Once every candidate has had a turn, or nobody qualifies, the request is
//    open to every approved driver the town rules allow, so no ride gets stuck.
//
// The town, ranking and offer rules below are pure functions; only the loaders
// at the bottom touch the database.

const DISPATCH_ONLINE_SECONDS = 60;
const DISPATCH_RADIUS_KM = 5.0;
const DISPATCH_TIE_BAND_KM = 0.3;
const DISPATCH_OFFER_SECONDS = 20;
const DISPATCH_RETURN_WINDOW_MINUTES = 45; // default; the admin can change it (dispatch_settings)

/**
 * Whether the town rules let a driver take a ride, and why.
 *
 * @return 'local'|'way_back'|null 'local': the pickup is in the driver's franchise town.
 *   'way_back': the driver's last trip ended in the pickup town at most $returnWindowMinutes ago
 *   and this passenger is going to the driver's franchise town. null: not allowed.
 *   A ride whose pickup town is unknown (bookings from before the town rules) is open to all.
 */
function dispatchTownRole(?string $franchiseTown, ?string $pickupTown, ?string $destinationTown, ?string $lastDropoffTown, ?int $minutesSinceDropoff, int $returnWindowMinutes): ?string
{
    $same = static fn(?string $a, ?string $b): bool => $a !== null && $b !== null && trim($a) !== '' && strcasecmp(trim($a), trim($b)) === 0;
    if ($pickupTown === null || trim($pickupTown) === '') return 'local';
    if ($same($franchiseTown, $pickupTown)) return 'local';
    // A window of 0 minutes turns way-back trips off.
    if ($returnWindowMinutes > 0
        && $same($destinationTown, $franchiseTown)
        && $same($lastDropoffTown, $pickupTown)
        && $minutesSinceDropoff !== null && $minutesSinceDropoff >= 0 && $minutesSinceDropoff <= $returnWindowMinutes) {
        return 'way_back';
    }
    return null;
}

/** The town role of one driver (franchise town and last drop-off) for one ride row. */
function dispatchRoleForRide(array $ride, array $driver, int $returnWindowMinutes): ?string
{
    return dispatchTownRole(
        $driver['franchise_town'] ?? null,
        $ride['municipality'] ?? null,
        $ride['destination_municipality'] ?? null,
        $driver['last_dropoff_town'] ?? null,
        $driver['idle_minutes'] ?? null,
        $returnWindowMinutes,
    );
}

function dispatchHaversineKm(float $lat1, float $lng1, float $lat2, float $lng2): float
{
    $earth = 6371.0;
    $dLat = deg2rad($lat2 - $lat1);
    $dLng = deg2rad($lng2 - $lng1);
    $a = sin($dLat / 2) ** 2 + cos(deg2rad($lat1)) * cos(deg2rad($lat2)) * sin($dLng / 2) ** 2;
    return $earth * 2 * atan2(sqrt($a), sqrt(1 - $a));
}

/**
 * Ranks candidate drivers for one ride.
 *
 * @param array{pickup_lat: float|string|null, pickup_lng: float|string|null, municipality?: ?string, destination_municipality?: ?string} $ride
 * @param list<array{driver_id: int, lat: float, lng: float, idle_minutes: ?int, franchise_town?: ?string, last_dropoff_town?: ?string}> $drivers
 *   online, free, verified drivers; idle_minutes is the time since their last completed ride,
 *   which ended in last_dropoff_town
 * @param list<int> $declinedDriverIds drivers who declined this ride
 * @return list<array{driver_id: int, distance_km: float, idle_minutes: ?int, role: string}> best match first
 */
function dispatchRankDrivers(array $ride, array $drivers, array $declinedDriverIds, int $returnWindowMinutes = DISPATCH_RETURN_WINDOW_MINUTES): array
{
    if ($ride['pickup_lat'] === null || $ride['pickup_lng'] === null) return [];
    $pickupLat = (float)$ride['pickup_lat'];
    $pickupLng = (float)$ride['pickup_lng'];
    $declined = array_flip($declinedDriverIds);

    $ranked = [];
    foreach ($drivers as $driver) {
        if (isset($declined[$driver['driver_id']])) continue;
        $role = dispatchRoleForRide($ride, $driver, $returnWindowMinutes);
        if ($role === null) continue;
        $distance = dispatchHaversineKm($pickupLat, $pickupLng, $driver['lat'], $driver['lng']);
        if ($distance > DISPATCH_RADIUS_KM) continue;
        $ranked[] = ['driver_id' => $driver['driver_id'], 'distance_km' => round($distance, 2), 'idle_minutes' => $driver['idle_minutes'], 'role' => $role];
    }

    usort($ranked, static function (array $a, array $b): int {
        // The town's own drivers first; a driver on the way back gets what they leave.
        $local = ($a['role'] === 'local' ? 0 : 1) <=> ($b['role'] === 'local' ? 0 : 1);
        if ($local !== 0) return $local;
        // Same 300 m band: whoever waited longest goes first. A driver with no
        // completed ride yet has waited longest of all.
        $band = intdiv((int)round($a['distance_km'] * 1000), (int)round(DISPATCH_TIE_BAND_KM * 1000))
            <=> intdiv((int)round($b['distance_km'] * 1000), (int)round(DISPATCH_TIE_BAND_KM * 1000));
        if ($band !== 0) return $band;
        $idleA = $a['idle_minutes'] ?? PHP_INT_MAX;
        $idleB = $b['idle_minutes'] ?? PHP_INT_MAX;
        if ($idleA !== $idleB) return $idleB <=> $idleA;
        return [$a['distance_km'], $a['driver_id']] <=> [$b['distance_km'], $b['driver_id']];
    });
    return $ranked;
}

/**
 * Decides whether one driver may see and accept a waiting ride right now.
 *
 * @param list<array{driver_id: int, distance_km: float, idle_minutes: ?int, role: string}> $ranked from dispatchRankDrivers()
 * @param ?string $viewerRole this driver's town role for the ride, from dispatchTownRole(); null hides it
 * @return array{visible: bool, phase: string, rank: ?int, distance_km: ?float, role: ?string}
 *   phase is 'offer' while the ride goes driver by driver, 'open' once every allowed driver may see it.
 */
function dispatchOfferFor(int $driverId, array $ranked, int $waitingSeconds, ?string $viewerRole): array
{
    $rank = null;
    foreach ($ranked as $index => $candidate) {
        if ($candidate['driver_id'] === $driverId) {
            $rank = $index;
            break;
        }
    }
    $distance = $rank === null ? null : $ranked[$rank]['distance_km'];
    $offeredTo = intdiv(max(0, $waitingSeconds), DISPATCH_OFFER_SECONDS) + 1;

    $phase = (!$ranked || $offeredTo > count($ranked)) ? 'open' : 'offer';
    // The town rules come first: a driver they don't allow never sees the request.
    if ($viewerRole === null) {
        return ['visible' => false, 'phase' => $phase, 'rank' => null, 'distance_km' => null, 'role' => null];
    }
    // Nobody nearby is online, or every nearby driver has had a turn.
    if ($phase === 'open') {
        return ['visible' => true, 'phase' => 'open', 'rank' => $rank, 'distance_km' => $distance, 'role' => $viewerRole];
    }
    return ['visible' => $rank !== null && $rank < $offeredTo, 'phase' => 'offer', 'rank' => $rank, 'distance_km' => $distance, 'role' => $viewerRole];
}

/**
 * Filters one driver's ride list: waiting requests appear only while the town
 * rules allow this driver and the ride is offered to them, with the driver's
 * distance to the pickup and their role ('local' or 'way_back').
 *
 * @param list<array<string, mixed>> $rides rows with status, id, pickup_lat/lng, municipality,
 *   destination_municipality and waiting_seconds
 * @return list<array<string, mixed>>
 */
function dispatchVisibleRides(PDO $pdo, array $rides, int $driverId): array
{
    $waiting = array_values(array_filter($rides, static fn(array $ride): bool => $ride['status'] === 'finding'));
    $candidates = $waiting ? loadDispatchCandidates($pdo) : [];
    $declines = loadRideDeclines($pdo, array_map(static fn(array $ride): int => (int)$ride['id'], $waiting));
    $window = $waiting ? loadReturnWindowMinutes($pdo) : DISPATCH_RETURN_WINDOW_MINUTES;
    $viewer = $waiting ? loadDriverTownState($pdo, $driverId) : [];
    $visible = [];
    foreach ($rides as $ride) {
        if ($ride['status'] === 'finding') {
            $ranked = dispatchRankDrivers($ride, $candidates, $declines[(int)$ride['id']] ?? [], $window);
            $offer = dispatchOfferFor($driverId, $ranked, (int)($ride['waiting_seconds'] ?? 0), dispatchRoleForRide($ride, $viewer, $window));
            if (!$offer['visible']) continue;
            $ride['pickup_distance_km'] = $offer['distance_km'];
            $ride['dispatch_phase'] = $offer['phase'];
            $ride['dispatch_role'] = $offer['role'];
        }
        unset($ride['waiting_seconds']);
        $visible[] = $ride;
    }
    return $visible;
}

/**
 * Whether a driver may accept this waiting ride right now.
 */
function dispatchMayAccept(PDO $pdo, int $rideId, int $driverId): bool
{
    $statement = $pdo->prepare("SELECT id, status, pickup_lat, pickup_lng, municipality, destination_municipality, TIMESTAMPDIFF(SECOND, requested_at, CURRENT_TIMESTAMP) AS waiting_seconds FROM rides WHERE id = ?");
    $statement->execute([$rideId]);
    $ride = $statement->fetch();
    // Missing or already taken rides are left to the accept query to reject.
    if (!$ride || $ride['status'] !== 'finding') return true;
    $window = loadReturnWindowMinutes($pdo);
    $ranked = dispatchRankDrivers($ride, loadDispatchCandidates($pdo), loadRideDeclines($pdo, [$rideId])[$rideId] ?? [], $window);
    $role = dispatchRoleForRide($ride, loadDriverTownState($pdo, $driverId), $window);
    return dispatchOfferFor($driverId, $ranked, (int)$ride['waiting_seconds'], $role)['visible'];
}

/**
 * Why the town rules stop a driver from taking a waiting ride, as an error message, or null when they allow it.
 */
function dispatchTownRefusal(PDO $pdo, int $rideId, int $driverId): ?string
{
    $statement = $pdo->prepare('SELECT status, municipality, destination_municipality FROM rides WHERE id = ?');
    $statement->execute([$rideId]);
    $ride = $statement->fetch();
    if (!$ride || $ride['status'] !== 'finding') return null;
    $driver = loadDriverTownState($pdo, $driverId);
    if (dispatchRoleForRide($ride, $driver, loadReturnWindowMinutes($pdo)) !== null) return null;
    $home = $driver['franchise_town'];
    if ($home === null || trim($home) === '') return 'Your franchise town is not set yet. Ask the admin to set it before taking rides.';
    return "This pickup is in {$ride['municipality']}, outside your franchise town ({$home}). You can take it only on your way back: right after a trip that ended in {$ride['municipality']}, with a passenger going to {$home}.";
}

// The driver's last completed ride: where it ended and how long ago.
const DISPATCH_LAST_RIDE_JOIN = "LEFT JOIN rides last_ride ON last_ride.id = (SELECT done.id FROM rides done WHERE done.driver_id = dp.user_id AND done.status = 'completed' ORDER BY done.completed_at DESC, done.id DESC LIMIT 1)";

/**
 * Online, free, verified drivers with a recent location.
 *
 * @return list<array{driver_id: int, lat: float, lng: float, idle_minutes: ?int, franchise_town: ?string, last_dropoff_town: ?string}>
 */
function loadDispatchCandidates(PDO $pdo): array
{
    $statement = $pdo->prepare("SELECT dp.user_id, dp.last_lat, dp.last_lng, dp.franchise_town,
            last_ride.destination_municipality AS last_dropoff_town,
            TIMESTAMPDIFF(MINUTE, last_ride.completed_at, CURRENT_TIMESTAMP) AS idle_minutes
        FROM driver_profiles dp
        JOIN users u ON u.id = dp.user_id
        " . DISPATCH_LAST_RIDE_JOIN . "
        WHERE dp.verification_status = 'verified'
          AND u.is_active = 1
          AND dp.last_lat IS NOT NULL AND dp.last_lng IS NOT NULL
          AND dp.last_seen_at >= CURRENT_TIMESTAMP(3) - INTERVAL ? SECOND
          AND NOT EXISTS (SELECT 1 FROM rides busy WHERE busy.driver_id = dp.user_id AND busy.status IN ('accepted', 'arriving', 'in_progress'))");
    $statement->execute([DISPATCH_ONLINE_SECONDS]);
    return array_map(static fn(array $row): array => [
        'driver_id' => (int)$row['user_id'],
        'lat' => (float)$row['last_lat'],
        'lng' => (float)$row['last_lng'],
        'idle_minutes' => $row['idle_minutes'] === null ? null : (int)$row['idle_minutes'],
        'franchise_town' => $row['franchise_town'],
        'last_dropoff_town' => $row['last_dropoff_town'],
    ], $statement->fetchAll());
}

/**
 * One driver's franchise town and last drop-off, whether or not they are online.
 *
 * @return array{franchise_town: ?string, last_dropoff_town: ?string, idle_minutes: ?int}
 */
function loadDriverTownState(PDO $pdo, int $driverId): array
{
    $statement = $pdo->prepare("SELECT dp.franchise_town, last_ride.destination_municipality AS last_dropoff_town,
            TIMESTAMPDIFF(MINUTE, last_ride.completed_at, CURRENT_TIMESTAMP) AS idle_minutes
        FROM driver_profiles dp " . DISPATCH_LAST_RIDE_JOIN . " WHERE dp.user_id = ?");
    $statement->execute([$driverId]);
    $row = $statement->fetch();
    if (!$row) return ['franchise_town' => null, 'last_dropoff_town' => null, 'idle_minutes' => null];
    return [
        'franchise_town' => $row['franchise_town'],
        'last_dropoff_town' => $row['last_dropoff_town'],
        'idle_minutes' => $row['idle_minutes'] === null ? null : (int)$row['idle_minutes'],
    ];
}

/** Minutes after a drop-off in another town that a driver may still take way-back passengers there. */
function loadReturnWindowMinutes(PDO $pdo): int
{
    $minutes = $pdo->query('SELECT return_window_minutes FROM dispatch_settings WHERE id = 1')->fetchColumn();
    return $minutes === false ? DISPATCH_RETURN_WINDOW_MINUTES : (int)$minutes;
}

/**
 * Drivers who declined each ride.
 *
 * @param list<int> $rideIds
 * @return array<int, list<int>> ride id => declining driver ids
 */
function loadRideDeclines(PDO $pdo, array $rideIds): array
{
    if (!$rideIds) return [];
    $placeholders = implode(',', array_fill(0, count($rideIds), '?'));
    $statement = $pdo->prepare("SELECT ride_id, driver_id FROM ride_driver_declines WHERE ride_id IN ($placeholders)");
    $statement->execute(array_values($rideIds));
    $declines = [];
    foreach ($statement->fetchAll() as $row) $declines[(int)$row['ride_id']][] = (int)$row['driver_id'];
    return $declines;
}
