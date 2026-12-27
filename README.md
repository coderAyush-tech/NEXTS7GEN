# Next7Gen frontend

## Local development

Install dependencies with `npm ci` and run `npm run dev`.
The development server forwards `/api` requests to
`http://localhost:8080/api`. To use a different backend, set
`VITE_API_BASE_URL` in `.env.local`. Copying `.env.example` uses the
deployed Render backend for local development.

## Production

The production build defaults to
`https://next7gen-backend.onrender.com/api`. Set `VITE_API_BASE_URL` in the
deployment environment only when the backend URL changes. Rebuild after
changing the value because Vite embeds it at build time.

For Netlify, set the variable in the site's environment variables and trigger
a new deploy. The backend must be reachable from the deployed frontend.

## Checks

Run `npm run lint`, `npm run test:run`, and `npm run build`.

## Student and teacher portal API contract

The portal screens use these backend endpoints. Admin account creation requires
the admin Bearer token.

- POST /api/admin/students accepts fullName, email, phone, course, batch,
  enrollmentDate, address, and notes.
- POST /api/admin/teachers accepts fullName, email, phone, subjects,
  qualification, joiningDate, address, and notes.
- Each creation response returns credentialId and temporaryPassword.
- POST /api/student/login accepts studentId and password.
- GET /api/student/me returns the authenticated student's profile.
- POST /api/teacher/login accepts teacherId and password.
- GET /api/teacher/me returns the authenticated teacher's profile.

Generate unique IDs and cryptographically random temporary passwords on the
server. Store password hashes only and return the temporary password once.
Profile routes must identify the account from its validated Bearer token and
return only that account's details. Allow the deployed frontend origin in CORS.
