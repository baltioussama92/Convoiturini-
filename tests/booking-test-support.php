<?php
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    fwrite(STDERR, "Run booking acceptance tests from the command line.\n");
    exit(2);
}
if (getenv('COVOITURINI_TEST_ENABLE') !== '1') {
    fwrite(STDERR, "Set COVOITURINI_TEST_ENABLE=1 to enable disposable database fixtures.\n");
    exit(2);
}

$baseUrl = rtrim(getenv('COVOITURINI_TEST_BASE_URL') ?: 'http://localhost/Covoiturini', '/');
$baseHost = parse_url($baseUrl, PHP_URL_HOST);
if (!in_array($baseHost, ['localhost', '127.0.0.1', '::1'], true)) {
    fwrite(STDERR, "Booking tests may only target a local HTTP server.\n");
    exit(2);
}

$dbHost = getenv('COVOITURINI_DB_HOST') ?: '127.0.0.1';
if (!in_array($dbHost, ['localhost', '127.0.0.1', '::1'], true)) {
    fwrite(STDERR, "Booking tests may only use a local database host.\n");
    exit(2);
}

require_once __DIR__ . '/../php/db.php';
$databaseName = (string)$pdo->query('SELECT DATABASE()')->fetchColumn();
if ($databaseName !== 'covoiturini') {
    fwrite(STDERR, "Booking tests require the local covoiturini database; found '{$databaseName}'.\n");
    exit(2);
}

final class BookingHttpClient
{
    private string $cookieFile;
    private string $csrfToken = '';

    public function __construct(private string $baseUrl)
    {
        $cookieFile = tempnam(sys_get_temp_dir(), 'covoiturini-booking-');
        if ($cookieFile === false) {
            throw new RuntimeException('Could not create a temporary cookie jar.');
        }
        $this->cookieFile = $cookieFile;
    }

    public function __destruct()
    {
        if (is_file($this->cookieFile)) {
            unlink($this->cookieFile);
        }
    }

    public function get(string $path): array
    {
        return $this->request('GET', $path);
    }

    public function post(string $path, array $payload, bool $includeCsrf = true): array
    {
        if ($includeCsrf) {
            $payload['csrf_token'] = $this->csrfToken;
        }
        return $this->request('POST', $path, $payload);
    }

    public function login(string $email, string $password): void
    {
        $csrf = $this->get('php/csrf.php');
        bookingExpectHttp($csrf, 200, 'fetch CSRF token');
        $token = $csrf['body']['csrf_token'] ?? '';
        if ($token === '') {
            throw new RuntimeException('CSRF endpoint returned no token.');
        }

        $login = $this->post('php/login.php', [
            'identifier' => $email,
            'password' => $password,
            'csrf_token' => $token,
        ], false);
        bookingExpectHttp($login, 200, 'login');
        $this->csrfToken = (string)($login['body']['csrf_token'] ?? '');
        if ($this->csrfToken === '') {
            throw new RuntimeException('Login response returned no CSRF token.');
        }
    }

    public function createPostHandle(string $path, array $payload)
    {
        $payload['csrf_token'] = $this->csrfToken;
        $handle = curl_init($this->url($path));
        if ($handle === false) {
            throw new RuntimeException('Could not create a cURL handle.');
        }
        $this->configureHandle($handle, 'POST', $payload);
        return $handle;
    }

    public function decodeHandle($handle): array
    {
        $raw = curl_multi_getcontent($handle);
        return $this->decodeResponse($raw, (int)curl_getinfo($handle, CURLINFO_HTTP_CODE));
    }

    private function request(string $method, string $path, ?array $payload = null): array
    {
        $handle = curl_init($this->url($path));
        if ($handle === false) {
            throw new RuntimeException('Could not create a cURL handle.');
        }
        $this->configureHandle($handle, $method, $payload);
        $raw = curl_exec($handle);
        if ($raw === false) {
            $error = curl_error($handle);
            curl_close($handle);
            throw new RuntimeException('HTTP request failed: ' . $error);
        }
        $status = (int)curl_getinfo($handle, CURLINFO_HTTP_CODE);
        curl_close($handle);
        return $this->decodeResponse($raw, $status);
    }

    private function configureHandle($handle, string $method, ?array $payload): void
    {
        $headers = ['Accept: application/json'];
        $options = [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_COOKIEFILE => $this->cookieFile,
            CURLOPT_COOKIEJAR => $this->cookieFile,
            CURLOPT_CONNECTTIMEOUT => 5,
            CURLOPT_TIMEOUT => 20,
            CURLOPT_HTTPHEADER => $headers,
            CURLOPT_CUSTOMREQUEST => $method,
        ];
        if ($payload !== null) {
            $options[CURLOPT_HTTPHEADER][] = 'Content-Type: application/json';
            $options[CURLOPT_POSTFIELDS] = json_encode($payload, JSON_THROW_ON_ERROR);
        }
        curl_setopt_array($handle, $options);
    }

    private function decodeResponse(string|false $raw, int $status): array
    {
        if ($raw === false) {
            throw new RuntimeException('The server returned no response body.');
        }
        $body = json_decode($raw, true);
        if (!is_array($body)) {
            throw new RuntimeException('The server returned invalid JSON: ' . substr($raw, 0, 200));
        }
        return ['status' => $status, 'body' => $body];
    }

    private function url(string $path): string
    {
        return $this->baseUrl . '/' . ltrim($path, '/');
    }
}

final class BookingTestFixture
{
    private PDO $pdo;
    private array $userIds = [];
    private array $rideIds = [];
    private string $password = 'Booking-Test-Only-42';

    public function __construct()
    {
        global $pdo;
        $this->pdo = $pdo;
    }

    public function password(): string
    {
        return $this->password;
    }

    public function createUser(string $role): array
    {
        $token = bin2hex(random_bytes(6));
        $email = "booking-test-{$role}-{$token}@example.invalid";
        $phone = '+2162' . str_pad((string)random_int(0, 9999999), 7, '0', STR_PAD_LEFT);
        $statement = $this->pdo->prepare(
            'INSERT INTO users (name, phone, email, password_hash, gender)
             VALUES (:name, :phone, :email, :password_hash, \'male\')'
        );
        $statement->execute([
            'name' => 'Booking Test ' . ucfirst($role),
            'phone' => $phone,
            'email' => $email,
            'password_hash' => password_hash($this->password, PASSWORD_DEFAULT),
        ]);
        $id = (int)$this->pdo->lastInsertId();
        $this->userIds[] = $id;
        return ['id' => $id, 'email' => $email];
    }

    public function createRide(int $driverId, int $seats): int
    {
        $statement = $this->pdo->prepare(
            'INSERT INTO rides
             (user_id, title, start_name, start_lat, start_lng, end_name, end_lat, end_lng,
              ride_date, ride_time, seats_total, seats_left, price, gender_allowed, phone,
              distance_km, duration_min, status)
             VALUES
             (:user_id, :title, \'Manouba\', 36.808056, 10.097222, \'Ariana\', 36.866536, 10.164724,
              :ride_date, \'12:00:00\', :seats_total, :seats_left, 5.00, \'both\', \'+21620100000\',
              24.60, 26, \'active\')'
        );
        $statement->execute([
            'user_id' => $driverId,
            'title' => 'Booking acceptance test ' . bin2hex(random_bytes(4)),
            'ride_date' => (new DateTimeImmutable('+30 days'))->format('Y-m-d'),
            'seats_total' => $seats,
            'seats_left' => $seats,
        ]);
        $id = (int)$this->pdo->lastInsertId();
        $this->rideIds[] = $id;
        return $id;
    }

    public function database(): PDO
    {
        return $this->pdo;
    }

    public function cleanup(): void
    {
        $deleteRide = $this->pdo->prepare('DELETE FROM rides WHERE id = :id');
        foreach ($this->rideIds as $id) {
            $deleteRide->execute(['id' => $id]);
        }
        $deleteUser = $this->pdo->prepare('DELETE FROM users WHERE id = :id');
        foreach ($this->userIds as $id) {
            $deleteUser->execute(['id' => $id]);
        }
    }
}

function bookingExpect(bool $condition, string $message): void
{
    if (!$condition) {
        throw new RuntimeException($message);
    }
}

function bookingExpectHttp(array $response, int $status, string $action): void
{
    bookingExpect(
        $response['status'] === $status,
        "{$action}: expected HTTP {$status}, got {$response['status']} (" .
        json_encode($response['body'], JSON_UNESCAPED_SLASHES) . ')'
    );
}

function bookingLoginClient(string $email, string $password): BookingHttpClient
{
    global $baseUrl;
    $client = new BookingHttpClient($baseUrl);
    $client->login($email, $password);
    return $client;
}

function bookingParallelPosts(array $requests): array
{
    $multi = curl_multi_init();
    $handles = [];
    foreach ($requests as $index => $request) {
        $handle = $request['client']->createPostHandle($request['path'], $request['payload']);
        curl_multi_add_handle($multi, $handle);
        $handles[$index] = [$request['client'], $handle];
    }

    try {
        do {
            $result = curl_multi_exec($multi, $running);
            if ($result !== CURLM_OK && $result !== CURLM_CALL_MULTI_PERFORM) {
                throw new RuntimeException('Concurrent HTTP request failed with cURL code ' . $result);
            }
            if ($running > 0 && curl_multi_select($multi, 1.0) === -1) {
                usleep(10000);
            }
        } while ($running > 0);

        $responses = [];
        foreach ($handles as $index => [$client, $handle]) {
            $responses[$index] = $client->decodeHandle($handle);
        }
        return $responses;
    } finally {
        foreach ($handles as [, $handle]) {
            curl_multi_remove_handle($multi, $handle);
            curl_close($handle);
        }
        curl_multi_close($multi);
    }
}

function runBookingScenario(string $name, callable $scenario): void
{
    $fixture = new BookingTestFixture();
    try {
        $scenario($fixture);
        echo "PASS: {$name}\n";
    } finally {
        $fixture->cleanup();
    }
}
