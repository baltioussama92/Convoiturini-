<?php
declare(strict_types=1);
require_once __DIR__ . '/bootstrap.php';

require_method('GET');
$userId = require_auth();
$rideId = null;
if (array_key_exists('ride_id', $_GET)) {
    $rideId = filter_var($_GET['ride_id'], FILTER_VALIDATE_INT);
    if ($rideId === false || $rideId < 1) {
        respond(['ok' => false, 'error' => 'invalid_ride_id'], 422);
    }

    $ownerCheck = $pdo->prepare('SELECT user_id FROM rides WHERE id = :ride_id LIMIT 1');
    $ownerCheck->execute(['ride_id' => $rideId]);
    $owner = $ownerCheck->fetch();
    if (!$owner) {
        respond(['ok' => false, 'error' => 'ride_not_found'], 404);
    }
    if ((int)$owner['user_id'] !== $userId) {
        respond(['ok' => false, 'error' => 'forbidden'], 403);
    }
}

$sql =
    "SELECT b.id AS booking_id, b.ride_id, b.passenger_id, b.seats, b.message,
            b.status, b.created_at,
            r.title AS ride_title, r.start_name, r.end_name, r.ride_date, r.ride_time,
            r.seats_total, r.seats_left, r.price, r.status AS ride_status,
            u.name AS passenger_name,
            CASE WHEN b.status = 'accepted' THEN u.phone ELSE NULL END AS passenger_phone
     FROM bookings b
     JOIN rides r ON r.id = b.ride_id
     JOIN users u ON u.id = b.passenger_id
     WHERE r.user_id = :user_id
       AND b.status IN ('pending', 'accepted', 'rejected')";
$params = ['user_id' => $userId];
if ($rideId !== null) {
    $sql .= ' AND r.id = :ride_id';
    $params['ride_id'] = $rideId;
}
$sql .= " ORDER BY r.ride_date, r.ride_time, b.created_at";

$statement = $pdo->prepare($sql);
$statement->execute($params);
respond(['ok' => true, 'requests' => $statement->fetchAll()]);
