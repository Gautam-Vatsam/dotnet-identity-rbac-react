# Identity & RBAC React Admin

Run the API at http://localhost:5080 and the Vite application at http://localhost:5173.

Install packages with npm install and run npm run dev. The Vite proxy sends /api requests to the API.

The client uses credentials: include for the HttpOnly session cookie. It never reads the session cookie and never stores access/refresh tokens. Antiforgery request tokens are held in module memory only.
