import fs from 'node:fs';

const explicitUrl = (process.env.API_URL || process.env.PRODUCTION_API_URL || '').trim().replace(/\/+$/, '');

if (explicitUrl) {
  fs.writeFileSync(
    'src/environments/environment.ts',
    `export const environment = {\n  production: true,\n  apiUrl: '${explicitUrl}'\n};\n`
  );
  console.log(`Configured environment.ts with apiUrl: ${explicitUrl}`);
} else if (process.env.VERCEL === '1') {
  fs.writeFileSync(
    'src/environments/environment.ts',
    `export const environment = {\n  production: true,\n  apiUrl: ''\n};\n`
  );
  console.log('Configured environment.ts for Vercel same-origin /api proxy.');
} else {
  console.log('API_URL not set; keeping default src/environments/environment.ts');
}
