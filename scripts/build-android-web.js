const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

function findRouteFiles(dir, fileList = []) {
  if (!fs.existsSync(dir)) return fileList;
  for (const file of fs.readdirSync(dir)) {
    const filePath = path.join(dir, file);
    if (fs.statSync(filePath).isDirectory()) {
      findRouteFiles(filePath, fileList);
    } else if (file === 'route.ts' || file === 'route.js') {
      fileList.push(filePath);
    }
  }
  return fileList;
}

function findDynamicPageFiles(dir, fileList = []) {
  if (!fs.existsSync(dir)) return fileList;
  for (const file of fs.readdirSync(dir)) {
    const filePath = path.join(dir, file);
    if (fs.statSync(filePath).isDirectory()) {
      findDynamicPageFiles(filePath, fileList);
    } else if ((file === 'page.tsx' || file === 'page.js') && filePath.includes('[') && filePath.includes(']')) {
      fileList.push(filePath);
    }
  }
  return fileList;
}

const root = process.cwd();
const apiDir = path.join(root, 'src/app/api');
const appDir = path.join(root, 'src/app');
const savedContents = new Map();

try {
  if (fs.existsSync(apiDir)) {
    const routeFiles = findRouteFiles(apiDir);
    console.log(`[Android Build] Temporarily stubbing ${routeFiles.length} API routes for static export...`);
    for (const file of routeFiles) {
      savedContents.set(file, fs.readFileSync(file, 'utf8'));
      let placeholder = `export const dynamic = 'force-static';\nexport async function GET() { return new Response('static'); }\nexport async function POST() { return new Response('static'); }\n`;
      if (file.includes('[') && file.includes(']')) {
        placeholder += `export function generateStaticParams() { return [{ seriesSlug: 'default', slug: 'default', id: 'default' }]; }\n`;
      }
      fs.writeFileSync(file, placeholder, 'utf8');
    }
  }

  if (fs.existsSync(appDir)) {
    const pageFiles = findDynamicPageFiles(appDir);
    console.log(`[Android Build] Preparing ${pageFiles.length} dynamic pages for bundled export...`);
    for (const file of pageFiles) {
      const content = fs.readFileSync(file, 'utf8');
      savedContents.set(file, content);
      let modified = content;
      if (content.includes('force-dynamic')) {
        modified = content.replace(
          /export\s+const\s+dynamic\s*=\s*['"]force-dynamic['"];?/g,
          `export const dynamic = 'force-static';\nexport function generateStaticParams() { return [{ slug: 'default', id: 'default', bookId: 'default' }]; }`
        );
      } else {
        modified =
          `export const dynamic = 'force-static';\nexport function generateStaticParams() { return [{ slug: 'default', id: 'default', bookId: 'default' }]; }\n` +
          content;
      }
      fs.writeFileSync(file, modified, 'utf8');
    }
  }

  const sitemapFile = path.join(root, 'src/app/sitemap.ts');
  if (fs.existsSync(sitemapFile)) {
    const sitemapContent = fs.readFileSync(sitemapFile, 'utf8');
    if (sitemapContent.includes('export const revalidate')) {
      savedContents.set(sitemapFile, sitemapContent);
      fs.writeFileSync(
        sitemapFile,
        sitemapContent.replace(/export\s+const\s+revalidate\s*=\s*\d+;?/g, "export const dynamic = 'force-static';"),
        'utf8'
      );
    }
  }

  const outDir = path.join(root, 'out');
  if (fs.existsSync(outDir)) {
    console.log('[Android Build] Cleaning previous ./out directory...');
    fs.rmSync(outDir, { recursive: true, force: true });
  }

  console.log('[Android Build] Building bundled static assets into ./out ...');
  execSync('node --max-old-space-size=4096 node_modules/next/dist/bin/next build --webpack', {
    stdio: 'inherit',
    env: { ...process.env, EXPORT_STATIC: 'true', CAPACITOR_BUILD: 'true' },
  });
  console.log('[Android Build] Static bundle ready in ./out.');
} catch (error) {
  console.error('[Android Build] Failed:', error);
  process.exitCode = 1;
} finally {
  if (savedContents.size > 0) {
    console.log(`[Android Build] Restoring ${savedContents.size} route files...`);
    for (const [file, content] of savedContents.entries()) {
      fs.writeFileSync(file, content, 'utf8');
    }
  }
}
