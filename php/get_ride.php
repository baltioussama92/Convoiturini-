<?php
declare(strict_types=1);
require_once __DIR__ . '/bootstrap.php';

require_method('GET');
$userId = current_user_id();
$rideId = filter_input(INPUT_GET, 'id', FILTER_VALIDATE_INT);
if (!$rideId || $rideId < 1) {
    respond(['ok' => false, 'error' => 'invalid_ride_id'], 422);
}

$statement = $pdo->prepare(
    'SELECT r.*, u.name AS driver_name, u.email AS driver_email, u.gender AS driver_gender
     FROM rides r JOIN users u ON u.id = r.user_id WHERE r.id = :id LIMIT 1'
);
$statement->execute(['id' => $rideId]);
$ride = $statement->fetch();
if (!$ride) {
    respond(['ok' => false, 'error' => 'ride_not_found'], 404);
}

$points = $pdo->prepare(
    'SELECT point_order, lat, lng FROM ride_points
     WHERE ride_id = :ride_id ORDER BY point_order'
);
$points->execute(['ride_id' => $rideId]);
$ride['route_points'] = $points->fetchAll();

$myBooking = false;
$lastBooking = false;
if ($userId !== null) {
    $bookingStatement = $pdo->prepare(
        'SELECT id, status, seats FROM bookings
         WHERE ride_id = :ride_id AND passenger_id = :passenger_id
           AND status IN (\'pending\', \'accepted\')
         LIMIT 1'
    );
    $bookingStatement->execute(['ride_id' => $rideId, 'passenger_id' => $userId]);
    $myBooking = $bookingStatement->fetch();
    if ($myBooking) {
        $myBooking['seats'] = (int)$myBooking['seats'];
    }
    if (!$myBooking) {
        $lastBookingStatement = $pdo->prepare(
            'SELECT id, status, seats FROM bookings
             WHERE ride_id = :ride_id AND passenger_id = :passenger_id
             ORDER BY id DESC LIMIT 1'
        );
        $lastBookingStatement->execute(['ride_id' => $rideId, 'passenger_id' => $userId]);
        $lastBooking = $lastBookingStatement->fetch();
        if ($lastBooking) {
            $lastBooking['seats'] = (int)$lastBooking['seats'];
        }
    }
}

$isOwner = $userId !== null && (int)$ride['user_id'] === $userId;
$hasAcceptedBooking = $myBooking !== false && $myBooking['status'] === 'accepted';
if ($ride['status'] === 'full' && !$isOwner && !$hasAcceptedBooking) {
    $ride['phone'] = null;
}
respond([
    'ok' => true,
    'ride' => $ride,
    'my_booking' => $myBooking ?: null,
    'last_booking' => $lastBooking && $lastBooking['status'] === 'rejected' ? $lastBooking : null,
    'is_owner' => $isOwner,
]);
