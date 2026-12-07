<?php
declare(strict_types=1);
require_once __DIR__ . '/booking-test-support.php';

runBookingScenario('parallel duplicate booking requests', function (BookingTestFixture $fixture): void {
    $driver = $fixture->createUser('driver');
    $passenger = $fixture->createUser('passenger');
    $rideId = $fixture->createRide($driver['id'], 2);

    $anonymous = new BookingHttpClient(getenv('COVOITURINI_TEST_BASE_URL') ?: 'http://localhost/Covoiturini');
    bookingExpectHttp(
        $anonymous->post('php/request_booking.php', ['ride_id' => $rideId, 'seats' => 1], false),
        401,
        'unauthenticated request'
    );

    $first = bookingLoginClient($passenger['email'], $fixture->password());
    $second = bookingLoginClient($passenger['email'], $fixture->password());
    $payload = ['ride_id' => $rideId, 'seats' => 1, 'message' => 'Race test'];
    $responses = bookingParallelPosts([
        ['client' => $first, 'path' => 'php/request_booking.php', 'payload' => $payload],
        ['client' => $second, 'path' => 'php/request_booking.php', 'payload' => $payload],
    ]);

    $statuses = array_column($responses, 'status');
    sort($statuses);
    bookingExpect($statuses === [201, 409], 'Expected exactly one booking creation and one duplicate conflict.');
    $conflict = array_values(array_filter($responses, static fn(array $item): bool => $item['status'] === 409))[0];
    bookingExpect(
        ($conflict['body']['error'] ?? '') === 'booking_already_active',
        'The duplicate request should report booking_already_active.'
    );

    $statement = $fixture->database()->prepare(
        "SELECT COUNT(*) FROM bookings
         WHERE ride_id = :ride_id AND passenger_id = :passenger_id AND status = 'pending'"
    );
    $statement->execute(['ride_id' => $rideId, 'passenger_id' => $passenger['id']]);
    bookingExpect((int)$statement->fetchColumn() === 1, 'Exactly one pending booking must persist.');
    $ride = $fixture->database()->prepare('SELECT seats_left FROM rides WHERE id = :id');
    $ride->execute(['id' => $rideId]);
    bookingExpect((int)$ride->fetchColumn() === 2, 'A pending request must not consume seats.');
});
