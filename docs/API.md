# API

The backend is an Express scaffold mirroring the frontend entities. All routes
are prefixed `/api`. Production endpoints require `Authorization: Bearer <jwt>`.

## Auth

| Method | Path | Body | Description |
| --- | --- | --- | --- |
| POST | `/api/auth/login` | `{ email, password }` | Returns `{ token, user }` |
| POST | `/api/auth/register` | `{ name, email, password, role }` | Creates an account |
| GET | `/api/auth/me` | - | Current user profile |
| POST | `/api/auth/change-password` | `{ currentPassword, newPassword }` | Signed-in user changes their own password |
| POST | `/api/users/:id/password` | `{ password }` | Admin recovery when a user forgets their password |

## Users & students

| Method | Path | Description |
| --- | --- | --- |
| GET | `/api/users` | List users (admin) |
| GET | `/api/students` | List students (admin/teacher) |
| POST | `/api/students` | Create student (admin) |
| PATCH | `/api/students/:id` | Update student |
| DELETE | `/api/students/:id` | Remove student |

## Courses

| Method | Path | Description |
| --- | --- | --- |
| GET | `/api/courses` | List courses |
| POST | `/api/courses` | Create course (teacher/admin) |
| PATCH | `/api/courses/:id` | Update course |
| POST | `/api/courses/:id/enroll` | `{ studentId }` enroll a student |
| DELETE | `/api/courses/:id/enroll/:studentId` | Unenroll |

## Meetings (live classes)

| Method | Path | Description |
| --- | --- | --- |
| GET | `/api/meetings` | List meetings |
| POST | `/api/meetings` | Create meeting (teacher) |
| PATCH | `/api/meetings/:id` | Update meeting |
| DELETE | `/api/meetings/:id` | Cancel meeting |

## Tasks

| Method | Path | Description |
| --- | --- | --- |
| GET | `/api/tasks` | List tasks |
| POST | `/api/tasks` | Create task (teacher) |
| GET | `/api/tasks/:id/submissions` | List submissions |
| POST | `/api/tasks/:id/submit` | Student submits |
| PATCH | `/api/submissions/:id/grade` | Grade a submission |

## Tests

| Method | Path | Description |
| --- | --- | --- |
| GET | `/api/tests` | List tests |
| POST | `/api/tests` | Create test with questions |
| POST | `/api/tests/:id/submit` | Submit answers, get score |

## Grades

| Method | Path | Description |
| --- | --- | --- |
| GET | `/api/grades` | Grades for current user / course |
| PUT | `/api/grades/:studentId/:courseId` | Set grade (teacher) |

## Budget

| Method | Path | Description |
| --- | --- | --- |
| GET | `/api/budget` | Income/expense entries |
| POST | `/api/budget` | Add entry (admin) |
| DELETE | `/api/budget/:id` | Delete entry |

## Teacher applications

Teacher sign-up is an application until an administrator approves it. The
chosen password is stored as a bcrypt hash, so approval creates the account
without ever sending a plaintext password.

| Method | Path | Description |
| --- | --- | --- |
| POST | `/api/register-teacher` | Apply: `{ id, name, email, password }` |
| GET | `/api/pending-teachers` | Pending applications (admin) |
| POST | `/api/pending-teachers/:id/approve` | Create the Teacher account (admin) |
| POST | `/api/pending-teachers/:id/reject` | Reject the application (admin) |

## Row-level entities

Courses, homework, submissions and grades are upserted by ID, so two users
adding different rows cannot overwrite each other. The browser sends the
complete record, which the server keeps in a JSON column alongside the queryable
key columns. Students may only write their own submissions.

| Method | Path | Description |
| --- | --- | --- |
| GET | `/api/entities` | `{ courses, tasks, submissions, grades }` (students see only their submissions) |
| PUT | `/api/entities` | Upsert any of those four arrays by row ID |

This is now the concurrency-safe path for the four collections. The older
`/api/*` entity routes remain for direct use.

## Course rules

Outcomes and pauses are stored as rows. Students only see their own; teachers
and admins see all. Outcomes can be changed only by the role named in the route.

| Method | Path | Description |
| --- | --- | --- |
| GET | `/api/outcomes` | List outcomes (filter: `courseId`, `studentId`, `status`) |
| GET | `/api/pauses` | List pause requests (same filters) |
| PUT | `/api/rules` | Upsert `{ outcomes: [...], pauses: [...] }` by id |
| POST | `/api/outcomes/:id/confirm` | Teacher turns a flag into a failure, sets 30-day retention |
| POST | `/api/outcomes/:id/dismiss` | Teacher closes a flag without failing |
| POST | `/api/outcomes/:id/restore` | Admin alone can undo a failure |
| POST | `/api/pauses/:id/decide` | Teacher accepts or declines: `{ accept: true }` |
| POST | `/api/pauses/:id/resume` | Teacher closes an accepted pause, optionally `{ newGroupId }` |

A group is a course row carrying `groupName`. `PATCH /api/courses/:id` also
accepts `subjectName`, `groupName`, `semesterStart`, `semesterLengthDays` and
`courseLengthDays`, so semester settings are per group.

## Operations and demo state

| Method | Path | Description |
| --- | --- | --- |
| GET | `/api/health` | Liveness; does not touch the database, so it answers while the database starts |
| GET | `/api/state` | Shared demo state: `{ state: { "nokj-*": "<json string>" } }` (any signed-in user) |
| PUT | `/api/state` | Merge shared demo state. Send `{ state: { ... } }`. Only `nokj-*` keys are accepted |

`/api/state` is a last-write-wins shortcut used to let browsers share a demo.
It is not a replacement for the entity endpoints above; concurrent editors can
overwrite each other. Course rules (semesters, groups, outcomes, pauses) are
still stored client-side and carried through this endpoint.

## Error format

```json
{ "error": "message" }
```

Status codes: `400` bad request, `401` unauthenticated, `403` forbidden,
`404` not found, `500` server error.