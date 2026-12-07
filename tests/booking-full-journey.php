<?php
declare(strict_types=1);
require_once __DIR__ . '/booking-test-support.php';

runBookingScenario('request, accept, read back, and cancel', function (BookingTestFixture $fixture): void {
    $driver = $fixture->createUser('driver');
    $passenger = $fixture->createUser('passenger');
    $rideId = $fixture->createRide($driver['id'], 2);

    $anonymous = new BookingHttpClient(getenv('COVOITURINI_TEST_BASE_URL') ?: 'http://localhost/Covoiturini');
    bookingExpectHttp($anonymous->get('php/my_bookings.php'), 401, 'unauthenticated booking list');

    $passengerClient = bookingLoginClient($passenger['email'], $fixture->password());
    $ownerClient = bookingLoginClient($driver['email'], $fixture->password());
    bookingExpectHttp(
        $passengerClient->post('php/request_booking.php', ['ride_id' => $rideId, 'seats' => 1], false),
        419,
        'request without CSRF token'
    );

    $request = $passengerClient->post('php/request_booking.php', [
        'ride_id' => $rideId,
        'seats' => 1,
        'message' => 'Full journey acceptance test',
    ]);
    bookingExpectHttp($request, 201, 'create booking');
    $bookingId = (int)$request['body']['booking']['id'];

    $duplicate = $passengerClient->post('php/request_booking.php', ['ride_id' => $rideId, 'seats' => 1]);
    bookingExpectHttp($duplicate, 409, 'reject duplicate active booking');
    bookingExpect(($duplicate['body']['error'] ?? '') === 'booking_already_active', 'Duplicate response should be explicit.');

    $ownerRequests = $ownerClient->get('php/ride_requests.php?ride_id=' . $rideId);
    bookingExpectHttp($ownerRequests, 200, 'driver request list');
    bookingExpect(
        count(array_filter($ownerRequests['body']['requests'], static fn(array $item): bool =>
            (int)$item['booking_id'] === $bookingId && $item['status'] === 'pending'
        )) === 1,
        'Driver should read the persisted pending request.'
    );

    $wrongOwner = $passengerClient->post('php/respond_booking.php', [
        'booking_id' => $bookingId,
        'action' => 'accept',
    ]);
    bookingExpectHttp($wrongOwner, 403, 'passenger attempting driver action');

    $accepted = $ownerClient->post('php/respond_booking.php', [
        'booking_id' => $bookingId,
        'action' => 'accept',
    ]);
    bookingExpectHttp($accepted, 200, 'accept booking');
    bookingExpect(
        (int)$accepted['body']['ride']['seats_left'] === 1
            && $accepted['body']['booking']['status'] === 'accepted',
        'Accept should reduce available seats and return accepted status.'
    );

    $bookings = $passengerClient->get('php/my_bookings.php');
    bookingExpectHttp($bookings, 200, 'passenger booking list');
    $storedBooking = array_values(array_filter($bookings['body']['bookings'], static fn(array $item): bool =>
        (int)$item['id'] === $bookingId
    ));
    bookingExpect(
        count($storedBooking) === 1
            && $storedBooking[0]['status'] === 'accepted'
            && $storedBooking[0]['driver_phone'] === '+21620100000',
        'Passenger read-back should contain accepted status and driver contact.'
    );

    $cancelled = $passengerClient->post('php/cancel_booking.php', ['booking_id' => $bookingId]);
    bookingExpectHttp($cancelled, 200, 'cancel accepted booking');
    bookingExpect(
        $cancelled['body']['booking']['status'] === 'cancelled'
            && (int)$cancelled['body']['ride']['seats_left'] === 2
            && $cancelled['body']['ride']['status'] === 'active',
        'Cancellation should restore seats and reactivate the ride.'
    );

    $readBack = $fixture->database()->prepare(
        'SELECT b.status AS booking_status, r.seats_left, r.status AS ride_status
         FROM bookings b JOIN rides r ON r.id = b.ride_id WHERE b.id = :id'
    );
    $readBack->execute(['id' => $bookingId]);
    $state = $readBack->fetch();
    bookingExpect(
        $state['booking_status'] === 'cancelled'
            && (int)$state['seats_left'] === 2
            && $state['ride_status'] === 'active',
        'Database read-back should match the cancellation response.'
    );
});
