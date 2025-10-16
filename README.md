Clinic Backend - Full CRUD

Instructions:
1. Copy .env.example to .env and set MONGO_URI
2. npm install
3. npm run dev (if using nodemon) or npm start
4. API endpoints under /api/<collection>

Collections:
users, employees, payrolls, patients, appointments, medical-records, medicines, medicine-imports, purchase-transactions, invoices, payments


Additional features added:
- Authentication (JWT) at /api/auth
- Password hashing with bcrypt
- Validation using express-validator
- Pagination and filter support for GET list endpoints via query params: filter (JSON), page, limit, sort

Examples:
GET /api/patients?page=1&limit=10
GET /api/patients?filter={"gender":"Male"}&page=2

- Role-based protected routes added for each collection
- Validators added in /validators for all 11 collections
