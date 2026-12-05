// Node 24 can load the same public configuration validator as the app.
const { routes: registry } = require('../src/navigation/routes.ts');
const { readPublicConfig } = require('../src/lib/config.ts');
const { execFileSync } = require('node:child_process');
const {
  copyFileSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  existsSync,
  writeFileSync,
} = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');

const basePath = (process.env.PAGES_BASE_PATH ?? '').replace(/\/+$/, '');
const output = path.resolve(process.argv[2] ?? 'dist/pages');
const clientOnly = process.env.MICROHUB_PAGES_CLIENT_ONLY === '1';
const { error } = readPublicConfig(
  process.env.EXPO_PUBLIC_SUPABASE_URL,
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
);
if (error) {
  console.error(
    'GitHub Pages requires a Supabase project URL and public client key.',
  );
  console.error(error);
  process.exit(1);
}

execFileSync(
  process.execPath,
  [
    require.resolve('expo/bin/cli'),
    'export',
    '--platform',
    'web',
    '--output-dir',
    output,
  ],
  {
    stdio: 'inherit',
    env: {
      ...process.env,
      EXPO_NO_DOTENV: '1',
      MICROHUB_GITHUB_PAGES: '1',
      PAGES_BASE_PATH: basePath,
    },
  },
);

// Publish route-specific HTML as directory indexes. Auth stays in the browser.
const app = path.resolve('app');
const entry = path.join(output, 'index.html');
const favicon = readFileSync(path.join(output, 'favicon.ico'));
const revision = createHash('sha256')
  .update(favicon)
  .digest('hex')
  .slice(0, 12);
const iconHref = `href="${basePath}/favicon.ico"`;
function versionFavicon(file) {
  const html = readFileSync(file, 'utf8');
  if (!html.includes(iconHref))
    throw new Error('Expo favicon link is missing from ' + file);
  writeFileSync(
    file,
    html.replace(iconHref, `href="${basePath}/favicon.ico?v=${revision}"`),
  );
}
function writeClientDocument(file) {
  const html = readFileSync(file, 'utf8');
  const root = '<div id="root">';
  const start = html.indexOf(root);
  const scripts = html.indexOf('<script defer=', start);
  const hydrate = 'globalThis.__EXPO_ROUTER_HYDRATE__=true;';
  if (start < 0 || scripts < 0 || !html.includes(hydrate))
    throw new Error('Unknown Expo static document structure: ' + file);
  writeFileSync(
    file,
    (html.slice(0, start) + root + '</div>' + html.slice(scripts)).replace(
      hydrate,
      'globalThis.__EXPO_ROUTER_HYDRATE__=false;',
    ),
  );
}
versionFavicon(entry);
if (!clientOnly) writeClientDocument(entry);
const routes = new Set();
for (const file of readdirSync(app, { withFileTypes: true, recursive: true })) {
  if (!file.isFile() || !file.name.endsWith('.tsx')) continue;
  const name = file.name.slice(0, -'.tsx'.length);
  if (name.startsWith('_') || name.startsWith('+')) continue;
  const segments = path.relative(app, file.parentPath).split(path.sep);
  if (name !== 'index') segments.push(name);
  const route = segments.filter(
    (segment) => segment && !segment.startsWith('('),
  );
  if (route.some((segment) => segment.includes('['))) {
    throw new Error(
      'Dynamic Expo routes require a route-specific GitHub Pages build strategy.',
    );
  }
  if (route.length) routes.add(path.join(...route));
}
const registered = new Set(
  Object.values(registry)
    .map(({ pathname }) => pathname.slice(1))
    .filter(Boolean),
);
for (const route of routes)
  if (!registered.has(route)) throw new Error('Unregistered route: /' + route);
for (const route of registered) {
  if (!routes.has(route)) throw new Error('Missing Expo route: /' + route);
  const folder = path.join(output, route);
  mkdirSync(folder, { recursive: true });
  const routeEntry = path.join(output, route + '.html');
  if (!clientOnly) {
    versionFavicon(routeEntry);
    // Only these documents have initial markup independent of URL parameters.
    if (!['sign-in', 'register'].includes(route))
      writeClientDocument(routeEntry);
  }
  copyFileSync(
    clientOnly ? entry : routeEntry,
    path.join(folder, 'index.html'),
  );
}
const missing = path.join(output, '+not-found.html');
if (!clientOnly && existsSync(missing)) {
  versionFavicon(missing);
  writeClientDocument(missing);
}
copyFileSync(
  !clientOnly && existsSync(missing) ? missing : entry,
  path.join(output, '404.html'),
);
writeFileSync(path.join(output, '.nojekyll'), '');
