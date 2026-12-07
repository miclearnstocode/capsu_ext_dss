ALTER TABLE submission_attachments
  ADD COLUMN drive_id VARCHAR(255) NULL,
  ADD COLUMN drive_view_url VARCHAR(500) NULL;

UPDATE submission_attachments
SET drive_id = SUBSTRING(storage_reference, 8),
    drive_view_url = CONCAT('https://drive.google.com/file/d/', SUBSTRING(storage_reference, 8), '/view')
WHERE storage_reference LIKE 'gdrive:%' AND LENGTH(storage_reference) > 7;

UPDATE `advisory_services` s
JOIN submission_attachments a ON a.id = (
    SELECT MIN(first_file.id) FROM submission_attachments first_file
    WHERE first_file.submission_type = 'advisory_services' AND first_file.submission_id = s.submission_id
      AND first_file.drive_id IS NOT NULL
)
SET s.drive_id = a.drive_id, s.drive_view_url = a.drive_view_url
WHERE s.drive_view_url IS NULL OR s.drive_view_url = '' OR s.drive_view_url = a.drive_view_url;

UPDATE `awards_recognitions` s
JOIN submission_attachments a ON a.id = (
    SELECT MIN(first_file.id) FROM submission_attachments first_file
    WHERE first_file.submission_type = 'awards_recognitions' AND first_file.submission_id = s.submission_id
      AND first_file.drive_id IS NOT NULL
)
SET s.drive_id = a.drive_id, s.drive_view_url = a.drive_view_url
WHERE s.drive_view_url IS NULL OR s.drive_view_url = '' OR s.drive_view_url = a.drive_view_url;

UPDATE `extension_programs` s
JOIN submission_attachments a ON a.id = (
    SELECT MIN(first_file.id) FROM submission_attachments first_file
    WHERE first_file.submission_type = 'extension_programs' AND first_file.submission_id = s.submission_id
      AND first_file.drive_id IS NOT NULL
)
SET s.drive_id = a.drive_id, s.drive_view_url = a.drive_view_url
WHERE s.drive_view_url IS NULL OR s.drive_view_url = '' OR s.drive_view_url = a.drive_view_url;

UPDATE `extension_projects` s
JOIN submission_attachments a ON a.id = (
    SELECT MIN(first_file.id) FROM submission_attachments first_file
    WHERE first_file.submission_type = 'extension_projects' AND first_file.submission_id = s.submission_id
      AND first_file.drive_id IS NOT NULL
)
SET s.drive_id = a.drive_id, s.drive_view_url = a.drive_view_url
WHERE s.drive_view_url IS NULL OR s.drive_view_url = '' OR s.drive_view_url = a.drive_view_url;

UPDATE `extension_publications` s
JOIN submission_attachments a ON a.id = (
    SELECT MIN(first_file.id) FROM submission_attachments first_file
    WHERE first_file.submission_type = 'extension_publications' AND first_file.submission_id = s.submission_id
      AND first_file.drive_id IS NOT NULL
)
SET s.drive_id = a.drive_id, s.drive_view_url = a.drive_view_url
WHERE s.drive_view_url IS NULL OR s.drive_view_url = '' OR s.drive_view_url = a.drive_view_url;

UPDATE `faculty_involvement` s
JOIN submission_attachments a ON a.id = (
    SELECT MIN(first_file.id) FROM submission_attachments first_file
    WHERE first_file.submission_type = 'faculty_involvement' AND first_file.submission_id = s.submission_id
      AND first_file.drive_id IS NOT NULL
)
SET s.drive_id = a.drive_id, s.drive_view_url = a.drive_view_url
WHERE s.drive_view_url IS NULL OR s.drive_view_url = '' OR s.drive_view_url = a.drive_view_url;

UPDATE `seminars_attended` s
JOIN submission_attachments a ON a.id = (
    SELECT MIN(first_file.id) FROM submission_attachments first_file
    WHERE first_file.submission_type = 'seminars_attended' AND first_file.submission_id = s.submission_id
      AND first_file.drive_id IS NOT NULL
)
SET s.drive_id = a.drive_id, s.drive_view_url = a.drive_view_url
WHERE s.drive_view_url IS NULL OR s.drive_view_url = '' OR s.drive_view_url = a.drive_view_url;

UPDATE `trainings` s
JOIN submission_attachments a ON a.id = (
    SELECT MIN(first_file.id) FROM submission_attachments first_file
    WHERE first_file.submission_type = 'trainings' AND first_file.submission_id = s.submission_id
      AND first_file.drive_id IS NOT NULL
)
SET s.drive_id = a.drive_id, s.drive_view_url = a.drive_view_url
WHERE s.drive_view_url IS NULL OR s.drive_view_url = '' OR s.drive_view_url = a.drive_view_url;
