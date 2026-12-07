<?php
declare(strict_types=1);
require_once __DIR__ . '/bootstrap.php';

require_method('POST');
$userId = require_auth();
$data = input_data();
require_csrf($data);
$bookingId = integer_field($data, 'booking_id', 1, 2147483647);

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
        'SELECT id, user_id, seats_total, seats_left, status, ride_date, ride_time,
                (ride_date < CURDATE()
                 OR (ride_date = CURDATE() AND ride_time <= CURTIME())) AS is_past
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

    $isPassenger = (int)$booking['passenger_id'] === $userId;
    $isRideOwner = (int)$ride['user_id'] === $userId;
    $isAccepted = $booking['status'] === 'accepted';
    if (!$isPassenger && !($isRideOwner && $isAccepted)) {
        $fail('forbidden', 403);
    }
    if (!in_array($booking['status'], ['pending', 'accepted'], true)) {
        $fail('booking_not_cancellable', 409, 'Cette réservation ne peut plus être annulée.');
    }

    $remainingSeats = (int)$ride['seats_left'];
    $rideStatus = $ride['status'];
    if ($isAccepted) {
        $remainingSeats += (int)$booking['seats'];
        if ($remainingSeats > (int)$ride['seats_total']) {
            $fail('ride_seat_count_inconsistent', 409);
        }
        if ($rideStatus === 'full' && (int)$ride['is_past'] === 0) {
            $rideStatus = 'active';
        }
        $updateRide = $pdo->prepare(
            'UPDATE rides SET seats_left = :seats_left, status = :status WHERE id = :ride_id'
        );
        $updateRide->execute([
            'seats_left' => $remainingSeats,
            'status' => $rideStatus,
            'ride_id' => $rideId,
        ]);
    }

    $updateBooking = $pdo->prepare(
        'UPDATE bookings SET status = \'cancelled\' WHERE id = :booking_id'
    );
    $updateBooking->execute(['booking_id' => $bookingId]);
    $pdo->commit();
} catch (Throwable $exception) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    throw $exception;
}

$booking['id'] = (int)$booking['id'];
$booking['ride_id'] = (int)$booking['ride_id'];
$booking['passenger_id'] = (int)$booking['passenger_id'];
$booking['seats'] = (int)$booking['seats'];
$booking['status'] = 'cancelled';
respond([
    'ok' => true,
    'ride' => ['id' => $rideId, 'seats_left' => $remainingSeats, 'status' => $rideStatus],
    'booking' => $booking,
]);
