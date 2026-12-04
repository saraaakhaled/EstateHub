// Generates src/environments/environment.prod.ts from the API_URL environment variable.
// Vercel: Project Settings -> Environment Variables -> API_URL = https://your-api.onrender.com
const fs = require('fs');
const path = require('path');

const apiUrl = (process.env.API_URL || '').replace(/\/+$/, '');
if (!apiUrl && process.env.VERCEL) {
  console.error('ERROR: API_URL environment variable is required for production builds.');
  process.exit(1);
}

const content = `export const environment = {
  production: true,
  apiUrl: '${apiUrl || 'http://localhost:3000'}'
};
`;
fs.writeFileSync(path.join(__dirname, '..', 'src', 'environments', 'environment.prod.ts'), content);
console.log('environment.prod.ts generated with apiUrl =', apiUrl || '(local default)');
