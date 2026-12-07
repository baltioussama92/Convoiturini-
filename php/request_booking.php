<?php
declare(strict_types=1);
require_once __DIR__ . '/bootstrap.php';

require_method('POST');
$userId = require_auth();
$data = input_data();
require_csrf($data);

$rideId = integer_field($data, 'ride_id', 1, 2147483647);
$seats = integer_field($data, 'seats', 1, 8);
$message = $data['message'] ?? '';
if (!is_string($message)) {
    respond(['ok' => false, 'error' => 'invalid_message'], 422);
}
$message = trim($message);
$messageLength = function_exists('mb_strlen') ? mb_strlen($message, 'UTF-8') : strlen($message);
if ($messageLength > 255) {
    respond(['ok' => false, 'error' => 'invalid_message'], 422);
}
$message = $message === '' ? null : $message;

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
        'SELECT r.id, r.user_id, r.seats_left, r.gender_allowed, r.status,
                (r.ride_date < CURDATE()
                 OR (r.ride_date = CURDATE() AND r.ride_time <= CURTIME())) AS is_past
         FROM rides r
         WHERE r.id = :ride_id
         FOR UPDATE'
    );
    $rideStatement->execute(['ride_id' => $rideId]);
    $ride = $rideStatement->fetch();
    if (!$ride) {
        $fail('ride_not_found', 404);
    }
    if ($ride['status'] !== 'active') {
        $fail('ride_not_active', 409, 'Ce trajet n’est plus disponible.');
    }
    if ((int)$ride['is_past'] === 1) {
        $fail('ride_in_the_past', 409, 'Ce trajet est déjà passé.');
    }
    if ((int)$ride['user_id'] === $userId) {
        $fail('cannot_book_own_ride', 403, 'Vous ne pouvez pas réserver votre propre trajet.');
    }
    if ($seats > (int)$ride['seats_left']) {
        $fail('not_enough_seats', 422, 'Le nombre de places demandé dépasse les places restantes.');
    }

    $passengerStatement = $pdo->prepare('SELECT gender FROM users WHERE id = :user_id LIMIT 1');
    $passengerStatement->execute(['user_id' => $userId]);
    $passenger = $passengerStatement->fetch();
    if (!$passenger) {
        $fail('authentication_required', 401);
    }
    if ($ride['gender_allowed'] !== 'both' && $ride['gender_allowed'] !== $passenger['gender']) {
        $fail('gender_not_allowed', 403, 'Ce trajet est réservé à un autre genre.');
    }

    $existingStatement = $pdo->prepare(
        "SELECT id FROM bookings
         WHERE ride_id = :ride_id AND passenger_id = :passenger_id
           AND status IN ('pending', 'accepted')
         LIMIT 1"
    );
    $existingStatement->execute(['ride_id' => $rideId, 'passenger_id' => $userId]);
    if ($existingStatement->fetch()) {
        $fail('booking_already_active', 409, 'Vous avez déjà une demande active pour ce trajet.');
    }

    $insertStatement = $pdo->prepare(
        'INSERT INTO bookings (ride_id, passenger_id, seats, message, status)
         VALUES (:ride_id, :passenger_id, :seats, :message, \'pending\')'
    );
    $insertStatement->execute([
        'ride_id' => $rideId,
        'passenger_id' => $userId,
        'seats' => $seats,
        'message' => $message,
    ]);
    $bookingId = (int)$pdo->lastInsertId();
    $pdo->commit();
} catch (PDOException $exception) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    if (isset($exception->errorInfo[1]) && (int)$exception->errorInfo[1] === 1062) {
        respond([
            'ok' => false,
            'error' => 'booking_already_active',
            'message' => 'Vous avez déjà une demande active pour ce trajet.',
        ], 409);
    }
    throw $exception;
} catch (Throwable $exception) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    throw $exception;
}

respond([
    'ok' => true,
    'booking' => [
        'id' => $bookingId,
        'ride_id' => $rideId,
        'passenger_id' => $userId,
        'seats' => $seats,
        'message' => $message,
        'status' => 'pending',
    ],
], 201);
