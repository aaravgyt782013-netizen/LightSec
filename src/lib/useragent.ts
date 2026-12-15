export interface ParsedUA {
  browser: string;
  version: string;
  os: string;
  isBot: boolean;
  botName?: string;
}

const BOT_PATTERNS: Array<[RegExp, string]> = [
  [/HeadlessChrome/i, 'Headless Chrome'],
  [/Puppeteer/i, 'Puppeteer'],
  [/Playwright/i, 'Playwright'],
  [/PhantomJS/i, 'PhantomJS'],
  [/Selenium/i, 'Selenium'],
  [/curl\//i, 'curl'],
  [/Wget\//i, 'Wget'],
  [/python-requests/i, 'python-requests'],
  [/python-urllib/i, 'python-urllib'],
  [/httpx/i, 'httpx'],
  [/aiohttp/i, 'aiohttp'],
  [/go-http-client/i, 'Go HTTP client'],
  [/okhttp/i, 'OkHttp'],
  [/node-fetch/i, 'node-fetch'],
  [/undici/i, 'undici'],
  [/axios\//i, 'axios'],
  [/scrapy/i, 'Scrapy'],
  [/postmanruntime/i, 'Postman'],
  [/insomnia/i, 'Insomnia'],
  [/apache-httpclient/i, 'Apache HttpClient'],
];

export function parseUA(ua: string | null | undefined): ParsedUA {
  const raw = (ua || '').trim();
  if (!raw) return { browser: 'Unknown', version: '', os: 'Unknown', isBot: true, botName: 'No User-Agent' };

  for (const [re, name] of BOT_PATTERNS) {
    if (re.test(raw)) {
      return { browser: name, version: '', os: guessOs(raw), isBot: true, botName: name };
    }
  }

  // Browsers
  const edge = raw.match(/Edg(?:e|A|iOS)?\/([\d.]+)/);
  if (edge) return { browser: 'Edge', version: edge[1], os: guessOs(raw), isBot: false };
  const opera = raw.match(/OPR\/([\d.]+)/);
  if (opera) return { browser: 'Opera', version: opera[1], os: guessOs(raw), isBot: false };
  const firefox = raw.match(/Firefox\/([\d.]+)/);
  if (firefox) return { browser: 'Firefox', version: firefox[1], os: guessOs(raw), isBot: false };
  const chrome = raw.match(/Chrome\/([\d.]+)/);
  if (chrome) return { browser: 'Chrome', version: chrome[1], os: guessOs(raw), isBot: false };
  const safari = raw.match(/Version\/([\d.]+).*Safari/);
  if (safari) return { browser: 'Safari', version: safari[1], os: guessOs(raw), isBot: false };

  return { browser: 'Unknown browser', version: '', os: guessOs(raw), isBot: false };
}

function guessOs(raw: string): string {
  if (/Windows NT 10\.0/i.test(raw)) return 'Windows 10/11';
  if (/Windows NT 6\.3/i.test(raw)) return 'Windows 8.1';
  if (/Windows/i.test(raw)) return 'Windows';
  if (/Android/i.test(raw)) return 'Android';
  if (/iPhone|iPad|iPod/i.test(raw)) return 'iOS';
  if (/Mac OS X/i.test(raw)) return 'macOS';
  if (/CrOS/i.test(raw)) return 'ChromeOS';
  if (/Linux/i.test(raw)) return 'Linux';
  return 'Unknown OS';
}
