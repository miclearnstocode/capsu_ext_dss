ALTER TABLE tbl_users
  MODIFY COLUMN role ENUM('Staff', 'Admin', 'Evaluator', 'Extension Chair', 'Implementer') NOT NULL DEFAULT 'Staff';
