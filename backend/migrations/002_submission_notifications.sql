CREATE TABLE IF NOT EXISTS submission_notifications (
  id INT(11) NOT NULL AUTO_INCREMENT,
  submission_type VARCHAR(64) NOT NULL,
  submission_id INT(11) NOT NULL,
  status ENUM('Pending', 'Accepted', 'Rejected') NOT NULL,
  reason TEXT NULL,
  notified_to INT(11) NOT NULL,
  read_by_user ENUM('read', 'unread') NOT NULL DEFAULT 'unread',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY (notified_to, created_at),
  CONSTRAINT fk_submission_notifications_user
    FOREIGN KEY (notified_to) REFERENCES tbl_users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
