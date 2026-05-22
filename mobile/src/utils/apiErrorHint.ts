import { getApiBaseUrl } from '../api/baseUrl';

/**
 * Enriches common fetch/React Native failures with device-friendly guidance.
 */
export function messageWithNetworkHints(error: unknown, apiBaseUrl?: string): string {
  const base = apiBaseUrl ?? getApiBaseUrl();
  const msg = error instanceof Error ? error.message : 'Unknown error';
  const isNetworkFail =
    /network request failed/i.test(msg) || /^failed to fetch$/i.test(msg.trim());
  if (!isNetworkFail) {
    return msg;
  }

  const hasPlaceholderXs = /\.xx\b|\.XX\b|:xx\b|:XX\b|\b192\.168\.0\.xx\b/i.test(base);
  const placeholderNote = hasPlaceholderXs
    ? [
        '',
        '⚠️ Your API URL looks like our documentation placeholder (…0.xx…) — replace "xx" with a real digit from your Mac’s IP (often 192.168.x.N).',
      ]
    : [];

  return [
    msg.trim(),
    '',
    `The app tried: ${base}`,
    '',
    'Cannot reach your API.',
    '- On a real phone, "localhost" is the phone—not your laptop.',
    '- Quit Expo, find your Mac’s Wi‑Fi IPv4 (terminal: ipconfig getifaddr en0), then:',
    '  EXPO_PUBLIC_API_URL=http://192.168.1.YOUR_OCTET:3000 npx expo start --clear',
    '  Use only numbers — do not paste the literal letters "xx".',
    '- On the phone Safari, open http://YOUR_IP:3000/health — you must see OK JSON.',
    '- Run backend: npm run dev in backend/, allow UDP/TCP port 3000 in macOS Firewall if enabled.',
    ...placeholderNote,
    '',
    '(Register screen calls /api/auth/register (learner). Admin uses POST /api/auth/register-admin + bootstrap secret on backend.)',
  ].join('\n');
}
