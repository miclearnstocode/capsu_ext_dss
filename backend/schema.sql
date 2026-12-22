-- MySQL 8.0.16+ schema (InnoDB, utf8mb4)
-- InnoDB auto-creates indexes on FK columns, so no separate CREATE INDEX needed.


-- ---------------------------------------------------------------
-- Lookup tables
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS campus (
    id      BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    campus  VARCHAR(150) NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_campus_campus (campus)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS quarter (
    id       BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `quarter` SMALLINT UNSIGNED NOT NULL,
    `year`   SMALLINT UNSIGNED NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_quarter_year (`quarter`, `year`),
    CONSTRAINT chk_quarter CHECK (`quarter` BETWEEN 1 AND 4)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------
-- A1. Recognized community programs
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS a1_tbl_recognized_community_programs (
    id                   BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    quarter_id           BIGINT UNSIGNED NOT NULL,
    campus_id            BIGINT UNSIGNED NOT NULL,
    program              VARCHAR(255) NOT NULL,
    date_started         DATE NULL,
    description          TEXT NULL,
    `status`             VARCHAR(50) NULL,
    date_ended           DATE NULL,
    support_moa_bor_path VARCHAR(500) NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_a1rcp_quarter FOREIGN KEY (quarter_id) REFERENCES quarter(id) ON DELETE RESTRICT,
    CONSTRAINT fk_a1rcp_campus  FOREIGN KEY (campus_id)  REFERENCES campus(id)  ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------
-- A1. Training activities
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS a1_tbl_trainings (
    id                      BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    quarter_id              BIGINT UNSIGNED NOT NULL,
    campus_id               BIGINT UNSIGNED NOT NULL,
    training                VARCHAR(255) NOT NULL,
    venue                   VARCHAR(255) NULL,
    date_from               DATE NULL,
    date_to                 DATE NULL,
    duration                BIGINT NULL,
    num_persons_trained     BIGINT NULL,
    weight_persons_trained  DECIMAL(10,2) NULL,
    num_trainees_surveyed   BIGINT NULL,
    num_clients_rate        INT NULL,
    num_clients_timeliness  BIGINT NULL,
    remarks                 VARCHAR(500) NULL,
    support_file_path       VARCHAR(500) NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_a1t_quarter FOREIGN KEY (quarter_id) REFERENCES quarter(id) ON DELETE RESTRICT,
    CONSTRAINT fk_a1t_campus  FOREIGN KEY (campus_id)  REFERENCES campus(id)  ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------
-- A3. Program rating (one row per training)
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS a3_tbl_program_rate (
    id               BIGINT UNSIGNED NOT NULL,
    rating_1         BIGINT NOT NULL DEFAULT 0,
    rating_2         BIGINT NOT NULL DEFAULT 0,
    rating_3_good    BIGINT NOT NULL DEFAULT 0,
    rating_4_better  BIGINT NOT NULL DEFAULT 0,
    rating_5_best    BIGINT NOT NULL DEFAULT 0,
    PRIMARY KEY (id),
    CONSTRAINT fk_a3_training FOREIGN KEY (id) REFERENCES a1_tbl_trainings(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS a3a_tbl_program_rate_timeliness (
    id               BIGINT UNSIGNED NOT NULL,
    rating_1         BIGINT NOT NULL DEFAULT 0,
    rating_2         BIGINT NOT NULL DEFAULT 0,
    rating_3_good    BIGINT NOT NULL DEFAULT 0,
    rating_4_better  BIGINT NOT NULL DEFAULT 0,
    rating_5_best    BIGINT NOT NULL DEFAULT 0,
    PRIMARY KEY (id),
    CONSTRAINT fk_a3a_training FOREIGN KEY (id) REFERENCES a1_tbl_trainings(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------
-- A4. Adopters engaged
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS a4_tbl_adopters_engaged (
    id                    BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    quarter_id            BIGINT UNSIGNED NOT NULL,
    campus_id             BIGINT UNSIGNED NOT NULL,
    `name`                VARCHAR(255) NOT NULL,
    training              VARCHAR(255) NULL,
    `date`                DATE NULL,
    profitable_enterprise VARCHAR(255) NULL,
    net_income            BIGINT NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_a4_quarter FOREIGN KEY (quarter_id) REFERENCES quarter(id) ON DELETE RESTRICT,
    CONSTRAINT fk_a4_campus  FOREIGN KEY (campus_id)  REFERENCES campus(id)  ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------
-- A5.b Awards received
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS a5b_tbl_awards_received (
    id                    BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    quarter_id            BIGINT UNSIGNED NOT NULL,
    campus_id             BIGINT UNSIGNED NOT NULL,
    presenter             VARCHAR(255) NULL,
    `event`               VARCHAR(255) NULL,
    awarding_body_agency  VARCHAR(255) NULL,
    `date`                DATE NULL,
    place                 VARCHAR(255) NULL,
    award_recognition     VARCHAR(255) NULL,
    `level`               VARCHAR(100) NULL,
    support_file_path     TEXT NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_a5b_quarter FOREIGN KEY (quarter_id) REFERENCES quarter(id) ON DELETE RESTRICT,
    CONSTRAINT fk_a5b_campus  FOREIGN KEY (campus_id)  REFERENCES campus(id)  ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------
-- A5.2 Viable demo projects
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS a52_tbl_viable_demo_projects (
    id                      BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    campus_id               BIGINT UNSIGNED NOT NULL,
    quarter_id              BIGINT UNSIGNED NOT NULL,
    `name`                  VARCHAR(255) NOT NULL,
    annual_roi              DECIMAL(14,2) NULL,
    internal_rate_of_return DECIMAL(10,2) NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_a52_campus  FOREIGN KEY (campus_id)  REFERENCES campus(id)  ON DELETE RESTRICT,
    CONSTRAINT fk_a52_quarter FOREIGN KEY (quarter_id) REFERENCES quarter(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------
-- B. Linkages
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS b_tbl_linkages (
    id                 BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    campus_id          BIGINT UNSIGNED NOT NULL,
    quarter_id         BIGINT UNSIGNED NOT NULL,
    mandated_program   VARCHAR(255) NULL,
    extension_program  VARCHAR(255) NULL,
    `level`            VARCHAR(100) NULL,
    start_date         DATE NULL,
    `status`           VARCHAR(50) NULL,
    date_ended         DATE NULL,
    support_file_path  VARCHAR(500) NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_b_campus  FOREIGN KEY (campus_id)  REFERENCES campus(id)  ON DELETE RESTRICT,
    CONSTRAINT fk_b_quarter FOREIGN KEY (quarter_id) REFERENCES quarter(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS b_tbl_linkages_partners (
    id                        BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    linkages_id               BIGINT UNSIGNED NOT NULL,
    partner_agencies_involved VARCHAR(255) NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_bp_linkages FOREIGN KEY (linkages_id) REFERENCES b_tbl_linkages(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------
-- C. Published / utilized
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS c_tbl_published_utilized (
    id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    campus_id       BIGINT UNSIGNED NOT NULL,
    quarter_id      BIGINT UNSIGNED NOT NULL,
    title           VARCHAR(500) NOT NULL,
    authors         VARCHAR(500) NULL,
    utilized        VARCHAR(255) NULL,
    published       VARCHAR(255) NULL,
    date_published  DATE NULL,
    file_path       TEXT NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_c_campus  FOREIGN KEY (campus_id)  REFERENCES campus(id)  ON DELETE RESTRICT,
    CONSTRAINT fk_c_quarter FOREIGN KEY (quarter_id) REFERENCES quarter(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------
-- F. HRCESCE
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS f_tbl_hrcesce (
    id                         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    campus_id                  BIGINT UNSIGNED NOT NULL,
    quarter_id                 BIGINT UNSIGNED NOT NULL,
    faculty                    VARCHAR(255) NULL,
    department                 VARCHAR(255) NULL,
    competencies               VARCHAR(500) NULL,
    competency_area_and_topics VARCHAR(500) NULL,
    hours_devoted_extension    BIGINT NULL,
    support_file_path          TEXT NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_f_campus  FOREIGN KEY (campus_id)  REFERENCES campus(id)  ON DELETE RESTRICT,
    CONSTRAINT fk_f_quarter FOREIGN KEY (quarter_id) REFERENCES quarter(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------
-- CESO BAR
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ceso_bar (
    id                   BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    quarter_id           BIGINT UNSIGNED NOT NULL,
    campus_id            BIGINT UNSIGNED NOT NULL,
    active_partnerships  BIGINT NULL,
    weighted_trainees    DECIMAL(10,2) NULL,
    extension_programs   BIGINT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_ceso_campus_quarter (campus_id, quarter_id),
    CONSTRAINT fk_ceso_quarter FOREIGN KEY (quarter_id) REFERENCES quarter(id) ON DELETE RESTRICT,
    CONSTRAINT fk_ceso_campus  FOREIGN KEY (campus_id)  REFERENCES campus(id)  ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------
-- Monitoring (quarterly summary per campus)
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS monitoring (
    id                                   BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    campus_id                            BIGINT UNSIGNED NOT NULL,
    quarter_id                           BIGINT UNSIGNED NOT NULL,
    a1_rec_impl_programs                 BIGINT NULL,
    a1_a                                 BIGINT NULL,
    a2_num_benef_serv                    BIGINT NULL,
    a3_comm_rated_good_or_better         BIGINT NULL,
    a3_a_rated_timeliness_good_or_better BIGINT NULL,
    a4_num_adopters_engaged              BIGINT NULL,
    a5_num_impact_assesment              BIGINT NULL,
    a5_a                                 BIGINT NULL,
    a5_b_awards_related_extension        BIGINT NULL,
    a5_1_num_technologies                BIGINT NULL,
    a5_2_num_viable_demo                 BIGINT NULL,
    a6_funding_extension_services        BIGINT NULL,
    a6_1_utilization_rate_all_funds      BIGINT NULL,
    a7_supp_environment                  BIGINT NULL,
    b_linkages                           BIGINT NULL,
    c_publication_num                    BIGINT NULL,
    d_institutionalized_monitoring       BIGINT NULL,
    e_num_extension_activities_featured  BIGINT NULL,
    f_hrcesce                            BIGINT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_monitoring_campus_quarter (campus_id, quarter_id),
    CONSTRAINT fk_mon_campus  FOREIGN KEY (campus_id)  REFERENCES campus(id)  ON DELETE RESTRICT,
    CONSTRAINT fk_mon_quarter FOREIGN KEY (quarter_id) REFERENCES quarter(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;

-- Application accounts and submission workflow
CREATE TABLE IF NOT EXISTS tbl_users (
  id CHAR(36) PRIMARY KEY,
  email VARCHAR(254) NOT NULL UNIQUE,
  password_hash VARCHAR(255),
  google_sub VARCHAR(255) CHARACTER SET ascii COLLATE ascii_bin UNIQUE,
  username VARCHAR(255),
  first_name VARCHAR(255),
  middle_name VARCHAR(255),
  last_name VARCHAR(255),
  avatar_url TEXT,
  campus_id BIGINT UNSIGNED,
  role ENUM('Staff', 'Admin', 'Evaluator', 'Extension Chair', 'Implementer') NOT NULL DEFAULT 'Staff',
  is_enabled TINYINT(1) NOT NULL DEFAULT 1,
  position VARCHAR(255),
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (campus_id) REFERENCES campus(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS sessions (
  token_hash BINARY(32) PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  expires_at DATETIME NOT NULL,
  INDEX (expires_at),
  FOREIGN KEY (user_id) REFERENCES tbl_users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS tbl_forms (
  id INT AUTO_INCREMENT PRIMARY KEY,
  form VARCHAR(100) NOT NULL,
  status VARCHAR(40) NOT NULL,
  document_status VARCHAR(40) NOT NULL,
  campus_id BIGINT UNSIGNED NOT NULL,
  submitted_by CHAR(36) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  latest_change DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX (campus_id, status),
  FOREIGN KEY (campus_id) REFERENCES campus(id),
  FOREIGN KEY (submitted_by) REFERENCES tbl_users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS form_training (
  form_id INT PRIMARY KEY,
  training_id BIGINT UNSIGNED NOT NULL UNIQUE,
  FOREIGN KEY (form_id) REFERENCES tbl_forms(id),
  FOREIGN KEY (training_id) REFERENCES a1_tbl_trainings(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS tbl_activity_log (
  id INT AUTO_INCREMENT PRIMARY KEY,
  form_id INT NOT NULL,
  action VARCHAR(255) NOT NULL,
  document_status VARCHAR(40) NOT NULL,
  done_by CHAR(36) NOT NULL,
  done_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (form_id) REFERENCES tbl_forms(id),
  FOREIGN KEY (done_by) REFERENCES tbl_users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS tbl_notifications (
  id INT AUTO_INCREMENT PRIMARY KEY,
  form_id INT NOT NULL,
  status VARCHAR(40) NOT NULL,
  reason TEXT,
  notified_to CHAR(36) NOT NULL,
  notified_by CHAR(36) NOT NULL,
  read_by_user ENUM('read', 'unread') NOT NULL DEFAULT 'unread',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX (notified_to, created_at),
  FOREIGN KEY (form_id) REFERENCES tbl_forms(id),
  FOREIGN KEY (notified_to) REFERENCES tbl_users(id),
  FOREIGN KEY (notified_by) REFERENCES tbl_users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS login_attempt_limits (
  ip_address VARCHAR(45) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  attempt_count TINYINT UNSIGNED NOT NULL,
  expires_at DATETIME(6) NOT NULL,
  INDEX (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS registration_campus_requests (
  user_id CHAR(36) PRIMARY KEY,
  campus_id BIGINT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES tbl_users(id) ON DELETE CASCADE,
  FOREIGN KEY (campus_id) REFERENCES campus(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS verification_email_outbox (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  notification_id INT NOT NULL UNIQUE,
  recipient VARCHAR(254) NOT NULL,
  subject VARCHAR(255) NOT NULL,
  body TEXT NOT NULL,
  attempts INT UNSIGNED NOT NULL DEFAULT 0,
  next_attempt_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  sent_at DATETIME NULL,
  INDEX (sent_at, next_attempt_at),
  FOREIGN KEY (notification_id) REFERENCES tbl_notifications(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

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

CREATE TABLE IF NOT EXISTS submission_attachments (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  submission_type VARCHAR(64) NOT NULL,
  submission_id BIGINT UNSIGNED NOT NULL,
  filename VARCHAR(255) NOT NULL,
  document_type VARCHAR(64) NULL,
  storage_reference VARCHAR(500) NOT NULL,
  drive_id VARCHAR(255) NULL,
  drive_view_url VARCHAR(500) NULL,
  INDEX idx_submission_attachments (submission_type, submission_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
