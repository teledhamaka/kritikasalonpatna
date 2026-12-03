// src/app/api/modify/route.ts
// DEPRECATED alias of GET /api/services (this URL was named 'modify' but only ever read
// services, and it left out nails + combo). Delete once nothing calls /api/modify.
export { GET } from '../services/route';
