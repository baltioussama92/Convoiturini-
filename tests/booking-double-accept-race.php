<?php
declare(strict_types=1);
require_once __DIR__ . '/booking-test-support.php';

runBookingScenario('competing accepts for the last seat', function (BookingTestFixture $fixture): void {
    $driver = $fixture->createUser('driver');
    $firstPassenger = $fixture->createUser('passenger-one');
    $secondPassenger = $fixture->createUser('passenger-two');
    $rideId = $fixture->createRide($driver['id'], 1);

    $firstPassengerClient = bookingLoginClient($firstPassenger['email'], $fixture->password());
    $secondPassengerClient = bookingLoginClient($secondPassenger['email'], $fixture->password());
    $firstRequest = $firstPassengerClient->post('php/request_booking.php', ['ride_id' => $rideId, 'seats' => 1]);
    $secondRequest = $secondPassengerClient->post('php/request_booking.php', ['ride_id' => $rideId, 'seats' => 1]);
    bookingExpectHttp($firstRequest, 201, 'first passenger request');
    bookingExpectHttp($secondRequest, 201, 'second passenger request');

    $ownerSessionOne = bookingLoginClient($driver['email'], $fixture->password());
    $ownerSessionTwo = bookingLoginClient($driver['email'], $fixture->password());
    $responses = bookingParallelPosts([
        [
            'client' => $ownerSessionOne,
            'path' => 'php/respond_booking.php',
            'payload' => ['booking_id' => $firstRequest['body']['booking']['id'], 'action' => 'accept'],
        ],
        [
            'client' => $ownerSessionTwo,
            'path' => 'php/respond_booking.php',
            'payload' => ['booking_id' => $secondRequest['body']['booking']['id'], 'action' => 'accept'],
        ],
    ]);

    $statuses = array_column($responses, 'status');
    sort($statuses);
    bookingExpect($statuses === [200, 409], 'Exactly one accept should succeed; the other must conflict.');
    $accepted = $fixture->database()->prepare(
        "SELECT COUNT(*) FROM bookings WHERE ride_id = :ride_id AND status = 'accepted'"
    );
    $accepted->execute(['ride_id' => $rideId]);
    bookingExpect((int)$accepted->fetchColumn() === 1, 'Only one booking may consume the last seat.');
    $ride = $fixture->database()->prepare('SELECT seats_left, status FROM rides WHERE id = :id');
    $ride->execute(['id' => $rideId]);
    $state = $ride->fetch();
    bookingExpect((int)$state['seats_left'] === 0 && $state['status'] === 'full', 'Ride must become full exactly once.');
});
