CREATE TABLE IF NOT EXISTS submission_attachments (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  submission_type VARCHAR(64) NOT NULL,
  submission_id BIGINT UNSIGNED NOT NULL,
  filename VARCHAR(255) NOT NULL,
  storage_reference VARCHAR(500) NOT NULL,
  INDEX idx_submission_attachments (submission_type, submission_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
