import dotenv from 'dotenv';

dotenv.config();

const missing = ['DATABASE_URL', 'JWT_SECRET'].filter((k) => !process.env[k]);
if (missing.length) {
  console.error(
    `\n[config] Missing required environment variable(s): ${missing.join(', ')}\n` +
      `Copy backend/.env.example to backend/.env and fill in the values.\n`
  );
  process.exit(1);
}

export const env = Object.freeze({
  port: Number(process.env.PORT) || 5000,
  databaseUrl: process.env.DATABASE_URL,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',
  adminRegistrationCode: process.env.ADMIN_REGISTRATION_CODE || '',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173'
});
