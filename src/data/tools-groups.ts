// Shared tool catalogue (TOOLS leg D): the hub bands and every tool page's
// derived related graph read the SAME GROUPS order. Media first, then
// WordPress, then Code & data. Adding or reordering a tool here moves it on
// the /tools/ hub and in each tool's related band at build time.
export type Variant = 'flagship' | 'media' | 'apk' | 'icon';
export type GroupKey = 'media' | 'wordpress' | 'code';
export type ToolItem = {
  slug: string;
  name: string;
  icon: string;
  variant?: Variant;
  job?: string;
  meta?: string;
};
export type ToolGroup = { key: GroupKey; label: string; items: ToolItem[] };

export const GROUPS: ToolGroup[] = [
  {
    key: 'media',
    label: 'Media',
    items: [
      {
        slug: 'image-compressor',
        name: 'Image Compressor & WebP Converter',
        icon: 'image',
        variant: 'flagship',
        job: 'Compress, resize and convert images to WebP, JPEG or PNG — in batches.',
        meta: 'webp · jpg · png · batch',
      },
      { slug: 'qr-generator', name: 'QR Code Generator', icon: 'qr', variant: 'media', job: 'QR codes for links, WiFi, text, email or SMS.' },
      { slug: 'password-generator', name: 'Password Generator', icon: 'key', variant: 'media', job: 'Random passwords + honest strength meter.' },
      { slug: 'apk-size-analyzer', name: 'APK Size Analyzer', icon: 'apk', variant: 'apk', job: 'Drop an .apk — see dex, native libs, res and assets by size.' },
      { slug: 'favicon-generator', name: 'Favicon & App Icon Generator', icon: 'favicon', variant: 'media', job: 'One image → favicon.ico, 6 PNGs and a manifest, zipped on-device.' },
      { slug: 'og-image-generator', name: 'OG Image Generator', icon: 'ogcard', variant: 'media', job: 'A 1200×630 social card from a title, description and brand colour.' },
      { slug: 'contrast-checker', name: 'Contrast Checker', icon: 'contrast', variant: 'media', job: 'WCAG 2.2 AA / AAA ratio for any two colours.' },
    ],
  },
  {
    key: 'wordpress',
    label: 'WordPress',
    items: [
      { slug: 'debug-log-analyzer', name: 'Debug Log Analyzer', icon: 'debug' },
      { slug: 'htaccess-generator', name: '.htaccess Generator', icon: 'shield' },
      { slug: 'wp-config-generator', name: 'wp-config.php Generator', icon: 'file' },
      { slug: 'nginx-config-generator', name: 'Nginx Config Generator', icon: 'server' },
      { slug: 'schema-generator', name: 'Schema / JSON-LD Generator', icon: 'code' },
      { slug: 'cron-expression-generator', name: 'Cron Expression Generator', icon: 'clock' },
      { slug: 'bulk-htaccess-redirect', name: 'Bulk .htaccess Redirect Generator', icon: 'redirect' },
      { slug: 'config-explainer', name: '.htaccess / Nginx Config Explainer', icon: 'chat' },
      { slug: 'htaccess-nginx-converter', name: '.htaccess → Nginx Converter', icon: 'swap' },
    ],
  },
  {
    key: 'code',
    label: 'Code & data',
    items: [
      { slug: 'json-formatter', name: 'JSON Formatter', icon: 'braces' },
      { slug: 'sqlite-mysql-converter', name: 'SQLite ⇄ MySQL Converter', icon: 'db' },
      { slug: 'serialize-unserialize', name: 'PHP Serialize / Unserialize', icon: 'tree' },
      { slug: 'docker-compose-validator', name: 'Docker Compose Validator', icon: 'compose' },
      { slug: 'conventional-commits', name: 'Conventional Commits Helper', icon: 'commit' },
      { slug: 'base64-encoder-decoder', name: 'Base64 Encoder & Decoder', icon: 'b64' },
      { slug: 'sha256-hash-checker', name: 'SHA-256 Hash Checker', icon: 'hash' },
    ],
  },
];
