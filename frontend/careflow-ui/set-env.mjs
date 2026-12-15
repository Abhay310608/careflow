import fs from 'node:fs';

const apiUrl = (process.env.API_URL || process.env.PRODUCTION_API_URL || '').trim().replace(/\/+$/, '');
if (apiUrl) {
  fs.writeFileSync(
    'src/environments/environment.ts',
    `export const environment = {\n  production: true,\n  apiUrl: '${apiUrl}'\n};\n`
  );
  console.log(`Configured environment.ts with apiUrl: ${apiUrl}`);
} else {
  console.log('API_URL not set; keeping default src/environments/environment.ts');
}
