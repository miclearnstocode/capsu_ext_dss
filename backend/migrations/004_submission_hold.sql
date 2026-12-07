-- Apply to the extension_dss submission schema before deploying Hold support.
ALTER TABLE `adopters_engaged`
  MODIFY COLUMN decision_status ENUM('Pending', 'Hold', 'Accepted', 'Rejected') NOT NULL DEFAULT 'Pending';

ALTER TABLE `advisory_services`
  MODIFY COLUMN decision_status ENUM('Pending', 'Hold', 'Accepted', 'Rejected') NOT NULL DEFAULT 'Pending';

ALTER TABLE `awards_recognitions`
  MODIFY COLUMN decision_status ENUM('Pending', 'Hold', 'Accepted', 'Rejected') NOT NULL DEFAULT 'Pending';

ALTER TABLE `extension_programs`
  MODIFY COLUMN decision_status ENUM('Pending', 'Hold', 'Accepted', 'Rejected') NOT NULL DEFAULT 'Pending';

ALTER TABLE `extension_projects`
  MODIFY COLUMN decision_status ENUM('Pending', 'Hold', 'Accepted', 'Rejected') NOT NULL DEFAULT 'Pending';

ALTER TABLE `extension_publications`
  MODIFY COLUMN decision_status ENUM('Pending', 'Hold', 'Accepted', 'Rejected') NOT NULL DEFAULT 'Pending';

ALTER TABLE `faculty_involvement`
  MODIFY COLUMN decision_status ENUM('Pending', 'Hold', 'Accepted', 'Rejected') NOT NULL DEFAULT 'Pending';

ALTER TABLE `seminars_attended`
  MODIFY COLUMN decision_status ENUM('Pending', 'Hold', 'Accepted', 'Rejected') NOT NULL DEFAULT 'Pending';

ALTER TABLE `student_involvement`
  MODIFY COLUMN decision_status ENUM('Pending', 'Hold', 'Accepted', 'Rejected') NOT NULL DEFAULT 'Pending';

ALTER TABLE `trainings`
  MODIFY COLUMN decision_status ENUM('Pending', 'Hold', 'Accepted', 'Rejected') NOT NULL DEFAULT 'Pending';

ALTER TABLE `viable_demo_projects`
  MODIFY COLUMN decision_status ENUM('Pending', 'Hold', 'Accepted', 'Rejected') NOT NULL DEFAULT 'Pending';

ALTER TABLE submission_reviews
  MODIFY COLUMN decision ENUM('Accepted', 'Rejected', 'Hold') NOT NULL;

ALTER TABLE submission_notifications
  MODIFY COLUMN status ENUM('Pending', 'Accepted', 'Rejected', 'Hold') NOT NULL;
