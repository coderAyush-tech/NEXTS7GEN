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
