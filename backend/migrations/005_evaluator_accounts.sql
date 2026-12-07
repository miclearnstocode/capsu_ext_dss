ALTER TABLE tbl_users
  MODIFY COLUMN role ENUM('Staff', 'Admin', 'Evaluator') NOT NULL DEFAULT 'Staff';

CREATE TABLE IF NOT EXISTS evaluator_decision_log (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  evaluator_id VARCHAR(36) NOT NULL,
  evaluator_name VARCHAR(511) NOT NULL,
  submission_type VARCHAR(64) NOT NULL,
  submission_id BIGINT UNSIGNED NOT NULL,
  previous_status ENUM('Pending', 'Hold', 'Accepted', 'Rejected') NOT NULL,
  decision ENUM('Hold', 'Accepted', 'Rejected') NOT NULL,
  remarks TEXT,
  decided_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  KEY idx_evaluator_log_submission (submission_type, submission_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
