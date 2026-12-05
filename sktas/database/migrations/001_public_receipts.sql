
CREATE TABLE public_receipts (
    receipt_id BIGINT PRIMARY KEY,
    published_by BIGINT NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    content_type VARCHAR(100) NOT NULL,
    file_size BIGINT NOT NULL,
    file_data MEDIUMBLOB NOT NULL,
    published_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_public_receipt_original
        FOREIGN KEY (receipt_id)
        REFERENCES receipts(receipt_id)
        ON DELETE RESTRICT,

    CONSTRAINT fk_public_receipt_publisher
        FOREIGN KEY (published_by)
        REFERENCES users(user_id)
        ON DELETE RESTRICT,

    CONSTRAINT chk_public_receipt_size
        CHECK (file_size BETWEEN 1 AND 5242880),

    CONSTRAINT chk_public_receipt_type
        CHECK (content_type IN ('image/jpeg', 'image/png'))

) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci;

