#!/usr/bin/env node

/**
 * One-step web preview for local testing:
 *
 *   npm run web
 *
 * - Reuses the Expo dev server if one is already running for this app; otherwise starts one
 *   on a free port, so there is no "use another port?" prompt.
 * - Serves the app at a fixed address with the cross-origin isolation headers expo-sqlite
 *   needs on web. With `web.output: "single"` the Expo CLI serves index.html itself, so the
 *   headers set in metro.config.js never reach the page.
 * - Builds the JavaScript bundle before opening the browser, so the page shows up ready
 *   instead of sitting blank while Metro bundles.
 * - Opens the app in a regular Arc tab and reuses that tab on later runs. On web the database
 *   lives in the browser's private storage, which only one tab per address can hold; a second
 *   tab stays blank. (`open -a Arc` would put it in a Little Arc pop-up, which Arc's
 *   AppleScript can't see, so every run would add another.)
 */

const { execFile, spawn } = require('child_process');
const fs = require('fs');
const http = require('http');
const net = require('net');
const path = require('path');

const ROOT = path.dirname(require.resolve('../app.json'));
const APP_NAME = require('../app.json').expo.name;
// The address you open. Keep it fixed: the browser ties the app's saved data to it.
const APP_PORT = 8083;
const APP_URL = `http://localhost:${APP_PORT}`;
// Where Metro may run, preferred port first. 8081, Expo's default, is often taken by another project.
const METRO_PORTS = Array.from({ length: 16 }, (_, i) => 8082 + i).filter((port) => port !== APP_PORT);
const PROXY_HEADER = 'x-healthlog-web-proxy';
const ARC_APP = '/Applications/Arc.app';

const startedAt = Date.now();
const log = (message) => console.log(`\x1b[36m[web]\x1b[0m ${message}`);
const elapsed = () => `${((Date.now() - startedAt) / 1000).toFixed(1)}s`;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** GETs a path from a local port. Resolves null when nothing answers. */
function get(port, urlPath, timeoutMs = 2000) {
  return new Promise((resolve) => {
    const req = http.get({ host: '127.0.0.1', port, path: urlPath, timeout: timeoutMs }, (res) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => (body += chunk));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body }));
      res.on('error', () => resolve(null));
    });
    req.on('timeout', () => req.destroy());
    req.on('error', () => resolve(null));
  });
}

function isPortFree(port) {
  return new Promise((resolve) => {
    const probe = net.createServer();
    probe.once('error', () => resolve(false));
    probe.listen(port, () => probe.close(() => resolve(true)));
  });
}

/** True when an Expo dev server for this app answers on the port. */
async function isAppMetro(port) {
  const status = await get(port, '/status');
  if (status?.body !== 'packager-status:running') return false;
  const page = await get(port, '/');
  return Boolean(page?.body.includes(`<title>${APP_NAME}</title>`));
}

async function waitForMetro(port, child) {
  const deadline = Date.now() + 120_000;
  while (child.exitCode === null && Date.now() < deadline) {
    if ((await get(port, '/status'))?.body === 'packager-status:running') return;
    await sleep(250);
  }
  throw new Error('The Expo dev server did not start. See its output above.');
}

/** Forwards APP_PORT to Metro, adding the headers expo-sqlite needs. Hot-reload websockets pass through. */
function startProxy(metroPort) {
  const server = http.createServer((req, res) => {
    const upstream = http.request(
      { host: '127.0.0.1', port: metroPort, method: req.method, path: req.url, headers: req.headers },
      (metroRes) => {
        res.writeHead(metroRes.statusCode, metroRes.statusMessage, {
          ...metroRes.headers,
          'cross-origin-embedder-policy': 'credentialless',
          'cross-origin-opener-policy': 'same-origin',
          [PROXY_HEADER]: '1',
        });
        metroRes.pipe(res);
      }
    );
    upstream.on('error', (error) => {
      if (!res.headersSent) res.writeHead(502, { 'content-type': 'text/plain' });
      res.end(`The Expo dev server on port ${metroPort} is not responding: ${error.message}`);
    });
    req.pipe(upstream);
  });

  server.on('upgrade', (req, socket, head) => {
    const upstream = net.connect(metroPort, '127.0.0.1', () => {
      let rawRequest = `${req.method} ${req.url} HTTP/${req.httpVersion}\r\n`;
      for (let i = 0; i < req.rawHeaders.length; i += 2) {
        rawRequest += `${req.rawHeaders[i]}: ${req.rawHeaders[i + 1]}\r\n`;
      }
      upstream.write(`${rawRequest}\r\n`);
      if (head.length) upstream.write(head);
      upstream.pipe(socket);
      socket.pipe(upstream);
    });
    upstream.on('error', () => socket.destroy());
    socket.on('error', () => upstream.destroy());
  });

  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(APP_PORT, () => resolve(server));
  });
}

/** Builds the app bundle, and the SQLite worker's, so the browser's first load doesn't wait on Metro. */
async function prebuild(metroPort) {
  const page = await get(metroPort, '/');
  const bundlePath = page?.body.match(/<script src="([^"]+)"/)?.[1]?.replace(/&amp;/g, '&');
  if (!bundlePath) return;
  log('Building the app…');
  const bundle = await get(metroPort, bundlePath, 600_000);
  const workerPath = bundle?.body.match(/"(\/node_modules\/expo-sqlite\/web\/worker\.bundle\?[^"]+)"/)?.[1];
  if (workerPath) await get(metroPort, workerPath, 600_000);
}

// Reloads the app's tab in Arc's front window, closing any duplicates, or opens one there.
// Prints the reused tab's index, or 0 for a new tab. URLs are fetched in one call: reading
// them tab by tab takes seconds once a window has a few hundred tabs. `front window` is
// spelled out each time because Arc can't resolve a window reference saved in a variable.
const OPEN_ARC_TAB = `
on run argv
  set appUrl to item 1 of argv
  tell application "Arc"
    set tabUrls to URL of every tab of front window
    set kept to 0
    repeat with i from (count of tabUrls) to 1 by -1
      set tabUrl to item i of tabUrls
      if class of tabUrl is text and tabUrl starts with appUrl then
        if kept is not 0 then close tab kept of front window
        set kept to i
      end if
    end repeat
    if kept is 0 then
      tell front window to make new tab with properties {URL:appUrl}
    else
      select tab kept of front window
      reload tab kept of front window
    end if
    activate
  end tell
  return kept
end run`;

function openInBrowser() {
  return new Promise((resolve) => {
    if (!fs.existsSync(ARC_APP)) {
      execFile('open', [APP_URL], () => resolve('opened in your default browser'));
      return;
    }
    // The first run may wait on macOS asking to let your terminal control Arc.
    execFile('osascript', ['-e', OPEN_ARC_TAB, `${APP_URL}/`], { timeout: 60_000 }, (error, stdout) => {
      if (!error) {
        resolve(stdout.trim() === '0' ? 'opened a new Arc tab' : 'reloaded your Arc tab');
        return;
      }
      execFile('open', ['-a', 'Arc', APP_URL], () =>
        resolve("opened in Arc without scripting access; close any older tab of the app")
      );
    });
  });
}

async function main() {
  // Already running from an earlier `npm run web`: just bring the app up.
  if ((await get(APP_PORT, '/'))?.headers[PROXY_HEADER]) {
    const how = await openInBrowser();
    log(`${APP_NAME} → ${APP_URL} (${how}, ${elapsed()}). Served by your earlier \`npm run web\`.`);
    return;
  }
  if (!(await isPortFree(APP_PORT))) {
    throw new Error(`Port ${APP_PORT} is in use by another program. Stop it and run this again.`);
  }

  // Only reuse a dev server on our preferred port. One elsewhere was started by something else,
  // such as `expo start --ios`, which may stop it while you're testing.
  let metroPort;
  let metro = null;
  if (await isAppMetro(METRO_PORTS[0])) {
    metroPort = METRO_PORTS[0];
    log(`Reusing the Expo dev server already running on port ${metroPort}.`);
  } else {
    for (const port of METRO_PORTS) {
      if (await isPortFree(port)) {
        metroPort = port;
        break;
      }
    }
    if (!metroPort) throw new Error(`No free port for the Expo dev server in ${METRO_PORTS.join(', ')}.`);
    log(`Starting the Expo dev server on port ${metroPort}…`);
    metro = spawn(path.join(ROOT, 'node_modules', '.bin', 'expo'), ['start', '--port', String(metroPort)], {
      cwd: ROOT,
      stdio: 'inherit',
    });
    await waitForMetro(metroPort, metro);
  }

  const proxy = await startProxy(metroPort);
  await prebuild(metroPort);
  const how = await openInBrowser();
  log(`${APP_NAME} is ready → ${APP_URL} (${how}, ${elapsed()}). Hot reload is on; press Ctrl+C to stop.`);

  const stop = () => {
    proxy.close();
    if (metro && metro.exitCode === null) metro.kill('SIGINT');
    else process.exit(0);
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
  process.on('SIGHUP', stop);
  metro?.on('exit', (code) => {
    proxy.close();
    process.exit(code ?? 0);
  });
}

main().catch((error) => {
  console.error(`[web] ${error.message}`);
  process.exit(1);
});
