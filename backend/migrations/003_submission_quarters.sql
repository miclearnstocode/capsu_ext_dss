-- Apply to the submission tables in extension_dss.sql. Existing records may have no known quarter.
ALTER TABLE `extension_programs`
  ADD COLUMN quarter_id INT NULL,
  ADD CONSTRAINT fk_extension_programs_quarter
    FOREIGN KEY (quarter_id) REFERENCES quarter (id) ON DELETE RESTRICT;

ALTER TABLE `trainings`
  ADD COLUMN quarter_id INT NULL,
  ADD CONSTRAINT fk_trainings_quarter
    FOREIGN KEY (quarter_id) REFERENCES quarter (id) ON DELETE RESTRICT;

ALTER TABLE `extension_projects`
  ADD COLUMN quarter_id INT NULL,
  ADD CONSTRAINT fk_extension_projects_quarter
    FOREIGN KEY (quarter_id) REFERENCES quarter (id) ON DELETE RESTRICT;

ALTER TABLE `advisory_services`
  ADD COLUMN quarter_id INT NULL,
  ADD CONSTRAINT fk_advisory_services_quarter
    FOREIGN KEY (quarter_id) REFERENCES quarter (id) ON DELETE RESTRICT;

ALTER TABLE `faculty_involvement`
  ADD COLUMN quarter_id INT NULL,
  ADD CONSTRAINT fk_faculty_involvement_quarter
    FOREIGN KEY (quarter_id) REFERENCES quarter (id) ON DELETE RESTRICT;

ALTER TABLE `extension_publications`
  ADD COLUMN quarter_id INT NULL,
  ADD CONSTRAINT fk_extension_publications_quarter
    FOREIGN KEY (quarter_id) REFERENCES quarter (id) ON DELETE RESTRICT;

ALTER TABLE `seminars_attended`
  ADD COLUMN quarter_id INT NULL,
  ADD CONSTRAINT fk_seminars_attended_quarter
    FOREIGN KEY (quarter_id) REFERENCES quarter (id) ON DELETE RESTRICT;

ALTER TABLE `awards_recognitions`
  ADD COLUMN quarter_id INT NULL,
  ADD CONSTRAINT fk_awards_recognitions_quarter
    FOREIGN KEY (quarter_id) REFERENCES quarter (id) ON DELETE RESTRICT;

ALTER TABLE `student_involvement`
  ADD COLUMN quarter_id INT NULL,
  ADD CONSTRAINT fk_student_involvement_quarter
    FOREIGN KEY (quarter_id) REFERENCES quarter (id) ON DELETE RESTRICT;

ALTER TABLE `adopters_engaged`
  ADD COLUMN quarter_id INT NULL,
  ADD CONSTRAINT fk_adopters_engaged_quarter
    FOREIGN KEY (quarter_id) REFERENCES quarter (id) ON DELETE RESTRICT;

ALTER TABLE `viable_demo_projects`
  ADD COLUMN quarter_id INT NULL,
  ADD CONSTRAINT fk_viable_demo_projects_quarter
    FOREIGN KEY (quarter_id) REFERENCES quarter (id) ON DELETE RESTRICT;
