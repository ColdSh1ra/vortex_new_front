/**
 * Analytics carried over from the previous crm-vortex.com site: two Google Analytics 4 properties,
 * Microsoft Clarity and Meta Pixel. They load only on the production domain, so test deployments and
 * local runs do not distort the statistics. All three notice client-side navigation themselves
 * (history changes): do not send page views by hand, they would be counted twice.
 */
const HOSTNAMES = ['crm-vortex.com', 'www.crm-vortex.com'];
const GOOGLE_IDS = ['G-5J8C7V3P5J', 'G-RG9XF2QCS5'];
const CLARITY_ID = 'lqt7kj269r';
const META_PIXEL_ID = '472126822336595';

type Queue = ((...args: unknown[]) => void) & {
  q?: unknown[]; queue?: unknown[]; push?: unknown; loaded?: boolean; version?: string; callMethod?: (...args: unknown[]) => void;
};
type AnalyticsWindow = Window & { dataLayer?: unknown[]; clarity?: Queue; fbq?: Queue; _fbq?: Queue };

function addScript(src: string) {
  const script = document.createElement('script');
  script.async = true;
  script.src = src;
  document.head.append(script);
}

function startGoogle(target: AnalyticsWindow) {
  const dataLayer = (target.dataLayer ??= []);
  // gtag.js reads `arguments` objects from the queue and ignores plain arrays.
  const gtag: (...args: unknown[]) => void = function () { dataLayer.push(arguments); };
  gtag('js', new Date());
  for (const id of GOOGLE_IDS) gtag('config', id);
  addScript(`https://www.googletagmanager.com/gtag/js?id=${GOOGLE_IDS[0]}`);
}

function startClarity(target: AnalyticsWindow) {
  const clarity: Queue = function () { (clarity.q ??= []).push(arguments); };
  target.clarity ??= clarity;
  addScript(`https://www.clarity.ms/tag/${CLARITY_ID}`);
}

function startMetaPixel(target: AnalyticsWindow) {
  if (target.fbq) return;
  const fbq: Queue = function (...args) { if (fbq.callMethod) fbq.callMethod(...args); else fbq.queue!.push(arguments); };
  Object.assign(fbq, { push: fbq, loaded: true, version: '2.0', queue: [] });
  target.fbq = target._fbq = fbq;
  fbq('init', META_PIXEL_ID);
  fbq('track', 'PageView');
  addScript('https://connect.facebook.net/en_US/fbevents.js');
}

/** The two Clarity events of the previous site; does nothing where analytics is off. */
export function trackEvent(name: 'clickedOnDemo' | 'requestedDemo') {
  (window as AnalyticsWindow).clarity?.('event', name);
}

/** Call once in the browser. The scripts wait for the page to load, so they do not slow it down. */
export function startAnalytics() {
  if (!HOSTNAMES.includes(window.location.hostname) || window.__VORTEX_PREVIEW__) return;
  const start = () => {
    startGoogle(window);
    startClarity(window);
    startMetaPixel(window);
  };
  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start, { once: true });
  // Links to the form; buttons that scroll to it call trackEvent themselves.
  document.addEventListener('click', (event) => {
    if (event.target instanceof Element && event.target.closest('a[href$="#trial-request"]')) trackEvent('clickedOnDemo');
  });
}
