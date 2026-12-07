CREATE TABLE IF NOT EXISTS submission_reviews (
  submission_type VARCHAR(64) NOT NULL,
  submission_id INT(11) NOT NULL,
  admin_id INT(11) NOT NULL,
  decision ENUM('Accepted', 'Rejected') NOT NULL,
  remarks TEXT NULL,
  PRIMARY KEY (submission_type, submission_id, admin_id),
  KEY (admin_id),
  CONSTRAINT fk_submission_reviews_admin
    FOREIGN KEY (admin_id) REFERENCES tbl_users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
