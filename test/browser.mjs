// Kiest een lokaal geïnstalleerde Chrome/Chromium (of het pad uit CHROME_PATH).
import fs from 'node:fs';
export function kiesBrowser() {
  const kandidaten = [process.env.CHROME_PATH, '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean);
  const pad = kandidaten.find((p) => fs.existsSync(p));
  if (!pad) throw new Error('Geen Chrome/Chromium gevonden. Zet CHROME_PATH of installeer Chrome.');
  return { executablePath: pad, args: ['--no-sandbox'] };
}
