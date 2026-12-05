import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const netlifyConfig = readFileSync('../netlify.toml', 'utf8');

describe('Netlify deployment configuration', () => {
  it('builds the frontend package into its Vite output directory', () => {
    expect(netlifyConfig).toContain('base = "frontend"');
    expect(netlifyConfig).toContain('command = "npm run build"');
    expect(netlifyConfig).toContain('publish = "dist"');
  });

  it('places the API proxy before the SPA fallback and uses the API prefix', () => {
    expect(netlifyConfig.indexOf('from = "/api/*"')).toBeLessThan(netlifyConfig.indexOf('from = "/*"'));
    expect(netlifyConfig).toContain('to = "https://classwise-api-example.onrender.com/api/:splat"');
    expect(netlifyConfig).toContain('VITE_API_BASE_URL = "/api"');
    expect(netlifyConfig).toContain('status = 200');
  });
});
