ALTER TABLE submission_attachments
  ADD COLUMN document_type VARCHAR(64) NULL AFTER filename;
