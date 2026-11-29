# Canvas as a source of ideas: four product questions (2026-11-29)

Status: research note. Not a spec. Not a decision. Not signed. It changes no rule.

Method: clean room. I read the Canvas source under ext/canvas-lms and ext/canvas-android
(paths below are relative to those folders) and the earlier reports under loops/canvas.
Behaviour is described in my own words. Paths are pointers only, so a reviewer can
confirm the behaviour. Source order for BrightPath behaviour stays: feature spec,
then BLUEPRINT.md, then Canvas as ideas. I did not read BrightPath specs for this note.

Confidence words: high = I read the code that does it. medium = I read part of the path
and inferred the rest. low = inferred from a client or a name.

## 1. Attendance register approval

What Canvas does
- Canvas core has no attendance register. Attendance is a separate service (Roll Call)
  reached through an external-tool assignment. Core knows it only by a fixed assignment
  title and skips some event broadcasts for it.
- So core has no approval step, no sign-off by an administrator, and no register
  lifecycle (draft, submitted, approved). I found none. That is a plain "no counterpart".
- The Roll Call mobile client shows the marking model: one status per student, per
  section, per date. The state is present, absent, late, or unmarked (unmarked is null).
  A mark is created once, then changed in place. Returning to unmarked removes the status.
  The client does not show who changed a mark or why.
- Roll Call's own server rules (approval, correction audit) are closed. I could not see them.
- The nearest thing in core is the gradebook. There, a correction is a new grade on the
  same submission. The grader must hold the grading permission in the course. Each
  grade change writes an audit record. The record holds the old and new grade or score,
  the old and new excused flag, who graded, the student, the assignment, and a version
  number. So in the gradebook a correction is allowed to the same people, needs no
  second person, and is itself recorded.
- Moderated grading is the only two-person step: a final grader picks among provisional
  grades and then publishes them. That is a course-level grader, not an administrator
  sign-off, and it is for grades, not attendance.

Where I saw it
- app/models/abstract_assignment.rb:73, :4100-4101 (fixed title, special case)
- app/models/submission.rb:3665 (broadcast skip for that case)
- app/models/abstract_assignment.rb:1297-1299, :1769 (an "attendance" submission type exists
  and is pass/fail)
- config/initializers/permissions_groups.rb:177, :191-192 (the tool is a permission that
  an administrator must enable)
- ../canvas-android/libs/canvas-api-2/src/main/java/com/instructure/canvasapi2/apis/AttendanceAPI.kt:38-68
  (read by section and date; create, update, delete of a status)
- ../canvas-android/libs/canvas-api-2/src/main/java/com/instructure/canvasapi2/models/Attendance.kt:42-43
  (states)
- app/models/abstract_assignment.rb:2354 (grader needs the grading permission)
- app/models/submission.rb:2360-2367 (a grade change triggers an audit write)
- app/models/auditors/grade_change.rb:44-62 (fields kept in the audit record)
- Earlier reports: loops/canvas/reports/F-closed.md:21-22 and
  loops/canvas/reports/E-mobile.md:240-246.

Quotations from the earlier reports (verified with grep -nF, see the end):
- loops/canvas/reports/F-closed.md:22: "attendance is a special assignment identified only by a fixed title."
- loops/canvas/reports/E-mobile.md:244: "Unmarked records are created; existing marked records are updated; returning an existing record to unmarked deletes its status."

Confidence: high that core has no approval step. High that gradebook corrections are
audited. Low on anything about Roll Call's server, because it is closed.

Smallest idea for BrightPath (a behaviour statement)
- A correction to a recorded attendance mark keeps the earlier value and records who
  changed it, when, from what, to what. Canvas gives no model for an administrator
  approval step. Whether BrightPath wants one is a BrightPath product decision for its own
  spec, not something Canvas answers.

## 2. Who a conversation message goes to

What Canvas does
- Audience: a message goes to individual users. The sender may type individual people,
  or a group token such as a course, a section, a group, or a differentiation tag.
  The server expands the token into the people the sender can see in it, drops the
  sender, and removes duplicates. The stored audience is always a list of people.
- Context: a conversation may carry one context, a course, a group, or the root account.
  It is optional. The context is stored on the conversation itself when it is first made.
  For a group context the parent course is also recorded as a label. Sections are
  recipient tokens, not conversation contexts.
- One-to-one conversations are matched again by a hash of the two people plus the context.
  So the same two people get a separate thread per course.
- Each person's view also holds labels (course or group codes). New messages are labelled
  only with codes that person can still see.
- Who may message whom: every recipient must be "known" to the sender. Known means they
  share an active course, section or group, with the section-visibility limits of the
  sender. A site-level permission to message anyone relaxes the strict check. When a
  context is named, recipients must be known through that context. People already in the
  conversation count as known for replies.
- Sending to a whole-course token needs a "message all" permission in that course.
  Naming a course context needs membership or a "send messages" permission. A student who
  is not staff may message only people in the course they are in. Some course settings force
  individual messages from instructors.
- A concluded course blocks sends by non-admins.
- Loss of relationship: nobody is removed from the thread. The history stays. The person
  can read it. Replying is checked again each time: it is refused if the course is
  concluded, or if the person has no non-concluded enrollment or visible non-concluded
  section. It is still allowed if a teacher is in the thread, or if the person observes
  all other participants. Otherwise it needs the send permission on the context.
  A refusal is "unauthorized". The labels for that person are narrowed to active codes.

Where I saw it
- app/controllers/conversations_controller.rb:405-440 (create: context, rights, concluded course,
  "restricted by role")
- app/controllers/conversations_controller.rb:969-1000 (add message: same checks plus locked reply)
- app/helpers/conversations_helper.rb:179-235 (turns tokens into people, uses the address book)
- app/helpers/conversations_helper.rb:264-270 (valid context types: account, course, group)
- app/helpers/conversations_helper.rb:21-45 (reply refusals)
- app/helpers/conversations_helper.rb:501-505 (missing right to send to a recipient)
- app/models/conversation.rb:79-100, :112-140 (private hash with context; context stored at creation)
- app/models/conversation.rb:486-505 (labels narrowed per person)
- app/models/conversation.rb:798-821 (reply lock rule after losing the relationship)
- lib/address_book/messageable_user.rb:23-45 (known users, through a context)
- lib/messageable_user/calculator.rb:23, :53, :127-155, :466-500 (tokens; section and
  visibility limits)

Confidence: high on context storage, token expansion and the reply rule. Medium on the
exact boundary of "known" (the calculator is long and I read its entry points and the
section scope, not every query).

Smallest idea for BrightPath
- A message audience is stored as a list of people, resolved at send time from the
  context the sender may see. The conversation keeps one fixed context chosen at
  creation. Reply rights are checked again at every reply, not only at creation. A person
  who loses the relationship keeps read access to history and is refused new replies,
  unless they still pass a context rule. Whether history stays readable for BrightPath
  (for example a transferred learner) is a privacy decision for BrightPath, not Canvas.

## 3. Sign-in while a sign-out is still finishing

What Canvas does
- Canvas is a server-rendered app with a server session, not a token held in the page.
  So there is no page-side "old cleanup" that races a new login in the main app.
- Logout stamps a "last logged out" time on the user, then destroys the current session
  and resets it. The stamp covers all of that user's sessions.
- Every later request compares the time the session was created or refreshed with that
  stamp. A session made before the stamp is thrown away. A session made after the stamp
  (a fresh login) is kept. So a slow or late logout from another tab or device cannot
  end a login that came after it, and old sessions in other tabs die on their next request.
- A login resets the session id first (to stop fixation) and keeps only a short list of
  carry-over keys. It does not reuse the old session.
- The one piece of in-page cleanup I found: after logout the login page may load an image
  from the file host that asks it to clear its file-access keys in its own session and
  to rotate a permissions key. It touches only the file host session, not the main one,
  so it cannot log out a new main session.
- A clock in the future for the stamp is ignored.
- What the user sees: after logout, a "logged out" landing or the login page. An old
  tab that makes a data request gets a login redirect with a "you must be logged in"
  warning, or a plain unauthorised answer for API/JSON calls.
- Gap I noticed: the comparison has a time resolution. A login created in the same
  instant as the logout is not covered by anything I read. I did not test it.
- There is an optional setting that forces a fresh login at the identity provider if the
  user logged out less than a minute ago.

Where I saw it
- app/controllers/login/shared.rb:57-66 (carry-over keys on login)
- app/controllers/login/shared.rb:165-197 (logout, flash, optional force-login window)
- app/controllers/application_controller.rb:2955-2966 (destroy session; stamp)
- app/models/user.rb:3856-3858 (the stamp)
- lib/authentication_methods.rb:190-235 (session older than the stamp is invalidated)
- lib/authentication_methods.rb:399-411, :444-451 (redirect or unauthorised answer)
- app/controllers/login/canvas_controller.rb:64-66 (session reset before checking the password)
- app/controllers/login_controller.rb:84-100, :141-147 (logout redirect, landing, file-host clear)
- app/views/login/canvas/new.html.erb:32-34 (the image that triggers the clear)
- I did not read any browser script for this. I did not look at the Android app.

Confidence: medium. High on the server rule. Low on what a user sees in a browser tab
mid-race, since I read no browser code.

Smallest idea for BrightPath
- A new sign-in must not be undone by an older sign-out. The rule: each sign-out records
  a time or counter, and a session is valid only if it was created after the latest
  sign-out. Old cleanup that arrives late can then only end sessions older than itself.
  Any in-page cleanup should touch only state owned by the session it was started for.
  This is a behaviour statement. BrightPath's session design is set elsewhere (ADR-005).

## 4. HTTP status of a state-changing POST that is not a create

What Canvas does
- Rule seen: an action that does not make a record answers 200 with a small body or the
  updated record. Failures answer 400, 401/403 or 422.
- 201 is used by only some create actions (46 explicit uses across controllers). It
  is not a Canvas-wide rule even for creates. For example, creating an enrollment and
  creating module items answer 200 (no status set).
- Concluding an enrollment is not a POST in Canvas: it is a DELETE with a task option.

Five endpoints (route, then what the controller renders)
1. POST courses/:course_id/enrollments/:id/accept. Renders a small success body, no
   status set, so 200. Invalid states answer 400.
   config/routes.rb:1404; app/controllers/enrollments_api_controller.rb:990-1006
2. POST courses/:course_id/enrollments/:id/reject. Same: success body, 200. Invalid
   states answer 400. config/routes.rb:1405; app/controllers/enrollments_api_controller.rb:1019-1028
3. POST courses/:course_id/quizzes/:quiz_id/submissions/:id/complete. Renders the
   serialised quiz submission, no status set, so 200.
   config/routes.rb:2422; app/controllers/quizzes/quiz_submissions_api_controller.rb:390-396, :432-444
4. POST courses/:course_id/assignments/:assignment_id/provisional_grades/publish.
   Renders a short "OK" message, 200. Refusals answer 400 (not moderated, already
   published) or 422 (a submission has no selected grade). Needs the grading permission
   plus moderation rights. config/routes.rb:1572; app/controllers/provisional_grades_controller.rb:223-276
5. POST courses/:course_id/modules/:module_id/items/:id/mark_read. Renders a short "OK"
   message, 200. A locked item answers 403.
   config/routes.rb:2352; app/controllers/context_module_items_api_controller.rb:742-750
Extra: POST conversations/mark_all_as_read renders an empty object, 200
(config/routes.rb:2038; app/controllers/conversations_controller.rb:751-754).
Contrast, a true create that does answer 201: creating a conversation
(app/controllers/conversations_controller.rb:502, :522).

Confidence: high. I read each controller action. I did not run any request.

Smallest idea for BrightPath
- A POST that moves an existing record between states answers 200 with the new state
  (or a small result), and only a POST that creates a record answers 201. Canvas is
  not consistent about creates, so it supports only the 200 half of this rule.

## What I did not do
- I ran no Canvas code and no tests. I read source only.
- I did not read BrightPath specs, BLUEPRINT.md or BrightPath code for this note.
- Roll Call and other closed services are not visible. Claims about them are low confidence.
- No quotation from Canvas source is included, on purpose (clean room). The only
  quotations are from the earlier reports and are listed above.

## Proof of quotations
Run from the repository root of the BrightPath clone. Each command printed its line.
- grep -nF "attendance is a special assignment identified only by a fixed title." ../../loops/canvas/reports/F-closed.md
- grep -nF "Unmarked records are created; existing marked records are updated; returning an existing record to unmarked deletes its status." ../../loops/canvas/reports/E-mobile.md
