CREATE TABLE bookings (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  ride_id INT UNSIGNED NOT NULL,
  passenger_id INT UNSIGNED NOT NULL,
  seats INT UNSIGNED NOT NULL DEFAULT 1,
  message VARCHAR(255) NULL,
  status ENUM('pending', 'accepted', 'rejected', 'cancelled') NOT NULL DEFAULT 'pending',
  seen_by_passenger TINYINT NOT NULL DEFAULT 0,
  active_passenger_id INT UNSIGNED
    GENERATED ALWAYS AS (
      CASE
        WHEN status IN ('pending', 'accepted') THEN passenger_id
        ELSE NULL
      END
    ) STORED,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT fk_bookings_ride FOREIGN KEY (ride_id) REFERENCES rides (id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_bookings_passenger FOREIGN KEY (passenger_id) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT chk_bookings_seats CHECK (seats BETWEEN 1 AND 8),
  CONSTRAINT chk_bookings_seen CHECK (seen_by_passenger IN (0, 1)),
  UNIQUE KEY uq_bookings_ride_active_passenger (ride_id, active_passenger_id),
  KEY idx_bookings_ride_status (ride_id, status),
  KEY idx_bookings_passenger_status (passenger_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
