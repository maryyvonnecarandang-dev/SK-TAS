-- System audit trail schema

USE sktas_db;

CREATE TABLE IF NOT EXISTS audit_logs (

    audit_id BIGINT AUTO_INCREMENT PRIMARY KEY,

    actor_id BIGINT NOT NULL,

    action VARCHAR(50) NOT NULL,

    target_id BIGINT NOT NULL,

    details VARCHAR(500) NOT NULL,

    created_at TIMESTAMP NOT NULL
        DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_audit_actor
        FOREIGN KEY (actor_id)
        REFERENCES users(user_id)
        ON DELETE RESTRICT
);
