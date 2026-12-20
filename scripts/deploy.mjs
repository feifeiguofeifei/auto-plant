// Builds the production bundle and publishes dist/ to the gh-pages branch (GitHub Pages).
// Usage: npm run deploy   (requires a git repo with a GitHub remote and gh auth / git credentials)
import { execSync } from 'node:child_process';
import fs from 'node:fs';
execSync('npm run build', { stdio: 'inherit' });
fs.writeFileSync('dist/.nojekyll', '');
execSync('npx gh-pages -d dist --dotfiles -m "Deploy AETHER Plant 01 digital twin"', { stdio: 'inherit' });
