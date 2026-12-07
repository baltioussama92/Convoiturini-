<?php
declare(strict_types=1);
require_once __DIR__ . '/bootstrap.php';

require_method('POST');
$userId = require_auth();
$data = input_data();
require_csrf($data);

$bookingId = integer_field($data, 'booking_id', 1, 2147483647);
$action = (string)($data['action'] ?? '');
if (!in_array($action, ['accept', 'reject'], true)) {
    respond(['ok' => false, 'error' => 'invalid_action'], 422);
}

$lookup = $pdo->prepare('SELECT ride_id FROM bookings WHERE id = :id LIMIT 1');
$lookup->execute(['id' => $bookingId]);
$bookingLookup = $lookup->fetch();
if (!$bookingLookup) {
    respond(['ok' => false, 'error' => 'booking_not_found'], 404);
}
$rideId = (int)$bookingLookup['ride_id'];

$pdo->beginTransaction();
$fail = static function (string $error, int $status, ?string $message = null) use ($pdo): void {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    $payload = ['ok' => false, 'error' => $error];
    if ($message !== null) {
        $payload['message'] = $message;
    }
    respond($payload, $status);
};

try {
    $rideStatement = $pdo->prepare(
        'SELECT id, user_id, seats_left, status
         FROM rides WHERE id = :ride_id FOR UPDATE'
    );
    $rideStatement->execute(['ride_id' => $rideId]);
    $ride = $rideStatement->fetch();
    if (!$ride) {
        $fail('ride_not_found', 404);
    }

    $bookingStatement = $pdo->prepare(
        'SELECT id, ride_id, passenger_id, seats, message, status
         FROM bookings WHERE id = :booking_id FOR UPDATE'
    );
    $bookingStatement->execute(['booking_id' => $bookingId]);
    $booking = $bookingStatement->fetch();
    if (!$booking) {
        $fail('booking_not_found', 404);
    }
    if ((int)$ride['user_id'] !== $userId) {
        $fail('forbidden', 403);
    }
    if ($booking['status'] !== 'pending') {
        $fail('booking_not_pending', 409, 'Cette demande a déjà été traitée.');
    }

    if ($action === 'accept') {
        if ($ride['status'] !== 'active' || (int)$ride['seats_left'] < (int)$booking['seats']) {
            $fail('not_enough_seats', 409, 'Plus assez de places');
        }

        $remainingSeats = (int)$ride['seats_left'] - (int)$booking['seats'];
        $rideStatus = $remainingSeats === 0 ? 'full' : 'active';
        $updateRide = $pdo->prepare(
            'UPDATE rides SET seats_left = :seats_left, status = :status WHERE id = :ride_id'
        );
        $updateRide->execute([
            'seats_left' => $remainingSeats,
            'status' => $rideStatus,
            'ride_id' => $rideId,
        ]);
        $bookingStatus = 'accepted';
    } else {
        $rideStatus = $ride['status'];
        $remainingSeats = (int)$ride['seats_left'];
        $bookingStatus = 'rejected';
    }

    $updateBooking = $pdo->prepare('UPDATE bookings SET status = :status WHERE id = :booking_id');
    $updateBooking->execute(['status' => $bookingStatus, 'booking_id' => $bookingId]);
    $pdo->commit();
} catch (Throwable $exception) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    throw $exception;
}

$booking['status'] = $bookingStatus;
$booking['id'] = (int)$booking['id'];
$booking['ride_id'] = (int)$booking['ride_id'];
$booking['passenger_id'] = (int)$booking['passenger_id'];
$booking['seats'] = (int)$booking['seats'];
respond([
    'ok' => true,
    'ride' => ['id' => $rideId, 'seats_left' => $remainingSeats, 'status' => $rideStatus],
    'booking' => $booking,
]);
