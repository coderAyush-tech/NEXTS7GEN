# Next7Gen frontend

## Local development

Install dependencies with `npm ci`. Copy `.env.example` to `.env.local` and set
`VITE_API_BASE_URL` to the backend API base URL. Run `npm run dev`.
The development server defaults to `http://localhost:8080/api` when the
variable is unset.

## Production

Set `VITE_API_BASE_URL` in the deployment environment to the public HTTPS API
base URL, including the `/api` prefix if the backend uses it. Rebuild after
changing the value because Vite embeds it at build time. Production builds
without this setting show a configuration error when an API request is made.

For Netlify, set the variable in the site's environment variables and trigger
a new deploy. The backend must be reachable from the deployed frontend.

## Checks

Run `npm run lint`, `npm run test:run`, and `npm run build`.
