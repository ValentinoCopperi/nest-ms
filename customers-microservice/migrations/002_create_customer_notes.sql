CREATE TABLE IF NOT EXISTS customer_notes (
    id CHAR(36) NOT NULL PRIMARY KEY,
    customer_id CHAR(36) NOT NULL,
    body VARCHAR(1000) NOT NULL,
    created_at DATETIME(3) NOT NULL,
    KEY customer_notes_timeline (customer_id, created_at, id),
    CONSTRAINT customer_notes_customer_fk
        FOREIGN KEY (customer_id) REFERENCES customers (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
