<?php
declare(strict_types=1);
require_once __DIR__ . '/bootstrap.php';

require_method('GET');
$userId = require_auth();

$statement = $pdo->prepare(
    "SELECT b.id, b.ride_id, b.seats, b.message, b.status, b.created_at, b.updated_at,
            r.start_name, r.end_name, r.ride_date, r.ride_time, r.price,
            u.name AS driver_name,
            CASE WHEN b.status = 'accepted' THEN r.phone ELSE NULL END AS driver_phone
     FROM bookings b
     JOIN rides r ON r.id = b.ride_id
     JOIN users u ON u.id = r.user_id
     WHERE b.passenger_id = :passenger_id
     ORDER BY b.created_at DESC, b.id DESC"
);
$statement->execute(['passenger_id' => $userId]);
$bookings = $statement->fetchAll();

$markSeen = $pdo->prepare(
    "UPDATE bookings
     SET seen_by_passenger = 1
     WHERE passenger_id = :passenger_id
       AND status IN ('accepted', 'rejected')
       AND seen_by_passenger = 0"
);
$markSeen->execute(['passenger_id' => $userId]);

respond(['ok' => true, 'bookings' => $bookings]);
