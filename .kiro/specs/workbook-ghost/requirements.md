# Requirements Document

## Introduction

Workbook Ghost is organised into three top-level folders: `core/`, `apps/weekly-log/`, and `apps/handover-pack/`. The `core/` folder contains the shared engine — question flow, storage, summary assembly, glossary management, and gap detection. Each app folder is a self-contained web app that imports only from `core/` for shared logic and adds its own question configuration, UI, and export behaviour. There is no single combined app; users open the specific app they need directly. There is no server, no AI model, and no account system. All data persists in `localStorage`.

---

## Glossary

- **Core**: The shared engine module located in the `core/` folder. It provides question flow management, response storage, summary assembly, glossary tracking, and gap detection. Apps import from `core/` but do not modify it.
- **App**: A self-contained web application located in `apps/<name>/`. Each App provides its own question configuration file and UI shell, and delegates all shared logic to the Core.
- **Question Configuration**: A declarative file within an App folder that defines the Question Set for that App. The Core reads this file at startup to know which questions to ask.
- **Session**: One completed run of the weekly question flow, representing a single week (or the final handover period).
- **Weekly Work Log**: The app located at `apps/weekly-log/`. It accumulates Sessions over time and lets the user browse past weeks.
- **Handover Pack**: The app located at `apps/handover-pack/`. It runs a single Session with handover-specific questions and exports the result as a self-contained document.
- **Question Set**: The ordered list of questions displayed to the user during a Session.
- **Response**: The user's free-text answer to a single question.
- **Summary**: The structured, human-readable digest automatically assembled from a Session's Responses.
- **Glossary**: The persistent list of codes, acronyms, and shortcuts the user has defined or that have been detected in Responses.
- **Gap List**: The list of items flagged as missing, incomplete, or unresolved during a Session.
- **Entry**: A key-value record in `localStorage` representing one piece of persisted data.
- **Export**: A downloadable file (JSON or plain text) generated from a completed Session or the full Work Log.
- **Store**: The `localStorage`-backed persistence layer managed by the Core.

---

## Requirements

### Requirement 1: Core Question Flow

**User Story:** As a user, I want to be walked through a fixed set of weekly questions one at a time, so that I can record my work without forgetting anything.

#### Acceptance Criteria

1. THE Core SHALL present questions to the user in the fixed pre-defined order established by the Question Set index.
2. WHEN the user submits a Response, THE Core SHALL advance to the next question in the Question Set.
3. WHEN the user submits a Response to the last question in the Question Set, THE Core SHALL mark the Session as complete, persist all Responses, and navigate the user to the summary view.
4. IF the user attempts to submit a Response that is empty or contains only whitespace characters, THEN THE Core SHALL display an inline validation message and SHALL NOT advance to the next question.
5. WHILE a Session is in progress, THE Core SHALL display the current question number and the total number of questions (e.g. "3 of 7").
6. WHILE a Session is in progress, WHEN the user reloads the page, THE Core SHALL restore the Session to the question at which the last Response was successfully submitted and SHALL repopulate all previously submitted Responses.

---

### Requirement 2: Response Persistence

**User Story:** As a user, I want my answers saved automatically as I go, so that I never lose work if I close the tab.

#### Acceptance Criteria

1. WHEN the user submits a Response, THE Store SHALL write that Response as a JSON string to `localStorage` before advancing to the next question.
2. THE Store SHALL key each Entry in `localStorage` using the format `{sessionId}_{questionIndex}`, where `sessionId` is the unique Session identifier and `questionIndex` is the zero-based position of the question within the Session.
3. WHEN a Session is marked complete, THE Store SHALL write the boolean value `true` as a JSON string under the key `{sessionId}_complete` in `localStorage`.
4. IF `localStorage` is unavailable, THEN THE Store SHALL display a warning banner that remains visible for the duration of the page session and SHALL continue to hold Responses in memory for the duration of the page session.
5. THE Store SHALL store all data as valid JSON strings.

---

### Requirement 3: Summary Assembly

**User Story:** As a user, I want a clear summary generated from my answers, so that I can share or review the week at a glance.

#### Acceptance Criteria

1. WHEN a Session is marked complete, THE Core SHALL assemble a Summary from all Responses recorded in that Session.
2. THE Summary SHALL include, in this order: the Session date range, each question paired with its Response in the sequence the questions were asked, and the Gap List consisting of all questions from that Session that received no Response.
3. WHEN the Summary screen is displayed, THE Core SHALL render the Summary in three named sections — "Date Range", "Questions & Answers", and "Unanswered Questions" — each preceded by a visible section heading.
4. WHILE viewing the Summary screen, THE Core SHALL provide a copy-to-clipboard control that places the full Summary as plain unformatted text on the system clipboard.
5. WHEN the copy-to-clipboard control is activated, THE Core SHALL display a confirmation message for a minimum of 2 seconds, after which the confirmation message SHALL be dismissed automatically.
6. IF a Session is marked complete but contains no Responses, THEN THE Core SHALL assemble a Summary that includes the Session date range, an empty "Questions & Answers" section, and a "Unanswered Questions" section listing all questions from that Session.

---

### Requirement 4: Glossary Management

**User Story:** As a user, I want a running glossary of my codes and abbreviations, so that anyone reading my notes can understand them.

#### Acceptance Criteria

1. THE Core SHALL maintain a Glossary that persists across page reloads and browser restarts.
2. WHEN the user submits a Response containing one or more patterns matching a term of 1–20 uppercase letters or digits followed by a colon and a definition of 1–280 characters, THE Core SHALL extract each matching term-definition pair and add them to the Glossary.
3. WHEN a Glossary entry is added for a term that already exists and the new definition is not empty, THE Core SHALL overwrite the previous definition with the new one.
4. WHEN the user navigates to the Glossary screen, THE Core SHALL display all Glossary entries sorted alphabetically by term.
5. WHEN the user confirms an inline edit on the Glossary screen, THE Core SHALL update that entry with the new definition, provided the new definition is not empty; IF the submitted definition is empty, THEN THE Core SHALL reject the edit and restore the previous definition.
6. WHEN the user confirms deletion of a Glossary entry, THE Core SHALL remove that entry from the Glossary permanently.
7. THE Store SHALL persist the Glossary to `localStorage` and SHALL update the stored value each time an entry is added, edited, or deleted.

---

### Requirement 5: Gap Detection

**User Story:** As a user, I want gaps and missing items captured automatically, so that nothing falls through the cracks.

#### Acceptance Criteria

1. WHEN assembling a Summary, THE Core SHALL scan all Responses in that Session for gap-signal phrases including "not done", "pending", "TODO", "follow up", "waiting on", "blocked", and "TBD" (case-insensitive).
2. WHEN a gap-signal phrase is detected in a Response, THE Core SHALL extract the containing unit of text — the full sentence if sentence boundaries are present, or the full line or bullet point if no sentence boundary exists — and add it to the Gap List for that Session only if an identical text unit is not already present in that Gap List.
3. WHEN displaying the Summary screen, THE Core SHALL render the Gap List as a section with a visible heading labelled "Gaps" that is visually separated from adjacent sections by spacing or a divider.
4. IF no gap-signal phrases are detected in a Session, THEN THE Core SHALL display a "No gaps found" message in the Gap List section.
5. WHILE viewing the Summary screen, THE user SHALL be able to mark any Gap List item as resolved, upon which THE Core SHALL render that item with a visual strikethrough and a "resolved" label.
6. WHEN a Gap List item is marked as resolved, THE Store SHALL persist the resolved state to `localStorage`.
7. IF the number of extracted gap text units for a Session reaches 50, THEN THE Core SHALL stop adding further items to the Gap List for that Session and display a notice indicating the gap limit has been reached.

---

### Requirement 6: Weekly Work Log

**User Story:** As a knowledge worker, I want to accumulate weekly logs over time, so that I can look back at any past week.

#### Acceptance Criteria

1. WHEN the user initiates a new Session, THE Weekly Work Log app SHALL create a Session scoped to the ISO calendar week (Monday–Sunday) containing the current date.
2. IF a Session for the current ISO calendar week already exists, THEN THE Weekly Work Log app SHALL prompt the user to either continue the existing Session or start a new blank Session for the same week, preserving the existing Session.
3. THE Weekly Work Log app SHALL display a list of all completed Sessions — defined as Sessions that have been explicitly saved and closed — ordered with the most recent date range first.
4. WHEN the user selects a past Session from the list, THE Weekly Work Log app SHALL display that Session's Summary, the Glossary snapshot captured at the time that Session was closed, and its Gap List.
5. WHEN the Export control is activated, THE Weekly Work Log app SHALL include all completed Sessions and the current active Glossary in the exported data.
6. WHEN the Export control is activated, THE Weekly Work Log app SHALL generate a JSON file and trigger a browser download with a filename of the format `worklog-YYYY-MM-DD.json`, where the date is the current date at the time of export.

---

### Requirement 7: Handover Pack

**User Story:** As an employee preparing to leave, I want to produce a handover document, so that my successor can understand my role and responsibilities quickly.

#### Acceptance Criteria

1. THE Handover Pack app SHALL use a dedicated Question Set that covers role responsibilities, ongoing projects, key contacts, recurring tasks, access credentials locations, and known gaps.
2. WHEN the user submits answers to all questions in the Handover Pack Question Set, THE Handover Pack app SHALL assemble a Summary consisting of the structured answers collected during the session and SHALL additionally append the full Glossary.
3. THE Handover Pack app SHALL provide an Export control that, once the Session is complete, downloads the Summary (comprising the structured answers, the Glossary, and the Gap List — the subset of Question Set items for which the user provided no answer or marked as unknown) as a plain-text `.txt` file.
4. WHEN the Export control is activated, THE Handover Pack app SHALL generate the file and trigger a browser download with a filename of the format `handover-YYYY-MM-DD.txt`.
5. THE Handover Pack app SHALL allow the user to restart and overwrite the single stored Session without affecting any data stored by the Weekly Work Log app.
6. IF the user activates the restart control on an already-completed Handover Pack Session, THEN THE Handover Pack app SHALL display a confirmation dialog, and IF the user confirms, THEN THE Handover Pack app SHALL clear all Session data, and IF the user cancels, THEN THE Handover Pack app SHALL dismiss the dialog and preserve all existing Session data unchanged.

---

### Requirement 8: App Extensibility (Skeleton Crew Contract)

**User Story:** As a developer, I want to create a new Workbook Ghost app by adding a folder and a question configuration, so that I can build new use cases without modifying the shared core.

#### Acceptance Criteria

1. THE Core SHALL accept a Question Configuration as its sole input for determining the Question Set, and SHALL NOT contain any hardcoded question text.
2. WHEN a new App folder is created under `apps/` containing a valid Question Configuration and an HTML entry point that imports the Core, THE Core SHALL run that App's question flow without any changes to files in `core/`.
3. THE Question Configuration SHALL be a single declarative file (JSON or JavaScript object literal) that specifies, for each question: a unique identifier, the question text, and whether a response is required.
4. IF a Question Configuration omits the required fields for any question entry, THEN THE Core SHALL throw a descriptive error at startup identifying the malformed entry before presenting any questions to the user.
5. THE Core SHALL expose its capabilities (question flow, storage, summary assembly, glossary management, gap detection) through a documented public API, and SHALL NOT require an App to access Core internals directly.

---

### Requirement 9: Data Reset and Privacy

**User Story:** As a user, I want to be able to wipe all my data, so that I can start fresh or hand off the device.

#### Acceptance Criteria

1. THE Application SHALL provide a "Clear all data" control visible within the settings screen without navigating to a sub-menu.
2. WHEN the user activates "Clear all data", THE Application SHALL display a confirmation dialog that states the total number of stored Entries that will be permanently deleted.
3. WHEN the user confirms the data deletion, THE Store SHALL remove all application-owned Entries from `localStorage`.
4. WHEN all application-owned Entries have been successfully removed from `localStorage`, THE Application SHALL return to the app home screen.
5. IF the user cancels the confirmation dialog, THEN THE Application SHALL dismiss the dialog and SHALL NOT modify any stored data.
6. IF `localStorage` removal fails, THEN THE Application SHALL dismiss the confirmation dialog, display an error message indicating that the data could not be deleted, and SHALL NOT partially remove any Entries.
