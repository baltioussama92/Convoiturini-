<?php
declare(strict_types=1);
require_once __DIR__ . '/bootstrap.php';

require_method('GET');
$userId = require_auth();

$statement = $pdo->prepare(
    "SELECT
       (SELECT COUNT(*)
        FROM bookings b
        JOIN rides r ON r.id = b.ride_id
        WHERE r.user_id = :driver_id AND b.status = 'pending') AS driver_pending,
       (SELECT COUNT(*)
        FROM bookings b
        WHERE b.passenger_id = :passenger_id
          AND b.status IN ('accepted', 'rejected')
          AND b.seen_by_passenger = 0) AS passenger_unseen"
);
$statement->execute(['driver_id' => $userId, 'passenger_id' => $userId]);
$counts = $statement->fetch();

respond([
    'ok' => true,
    'driver_pending' => (int)$counts['driver_pending'],
    'passenger_unseen' => (int)$counts['passenger_unseen'],
]);
