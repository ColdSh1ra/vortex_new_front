export const WEBSITE_SERVICES = [
  'productSearch', 'catalogSearch', 'liqpay', 'feedback', 'colors', 'account',
  'orders', 'shipments', 'balances', 'appointments', 'slider', 'design', 'garage',
  'vehicleCatalog', 'customization', 'favorites', 'ratings', 'invoiceHistory',
  'searchHistory', 'sitemap', 'seo', 'mscore', 'fluids', 'catalogGroups', 'blog',
  'homepage', 'header',
] as const;

export const WEBSITE_PLANS = [
  { id: 'free', price: 0 },
  { id: 'practical', price: 300 },
  { id: 'maximum', price: 500 },
] as const;

export type WebsitePackage = string;
export type WebsiteService = typeof WEBSITE_SERVICES[number];

export function isWebsiteServiceIncluded(plan: WebsitePackage, service: WebsiteService) {
  if (plan === 'maximum') return true;
  const position = WEBSITE_SERVICES.indexOf(service);
  return plan === 'free' ? position < 10 : position < 19 || service === 'mscore';
}

export function getWebsiteServiceKey(plan: WebsitePackage, service: WebsiteService) {
  if (plan === 'practical' && service === 'vehicleCatalog') return 'vehicleCatalogLimited';
  if (service === 'mscore' && plan !== 'free') return plan === 'practical' ? 'mscoreLimited' : 'mscoreFull';
  return service;
}

/**
 * Client sites shown in the examples slider. Each screenshot is the top of the page,
 * 1280 × 2000 (the card's 640 / 1000 shape), in client/public/imgs/websites/examples.
 */
export const WEBSITE_EXAMPLES = [
  { id: 'partsdim', name: 'PartsDim', price: 500 },
  { id: 'trueparts', name: 'TrueParts', price: 500 },
  { id: 'interauto', name: 'Interauto', price: 500 },
  { id: 'optionauto', name: 'OptionAuto', price: 500 },
] as const;

export const websiteExampleImage = (id: string) => `/imgs/websites/examples/${id}.webp`;

