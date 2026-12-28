const express = require('express');
const contentService = require('../services/contentService');
const { publicPaths, isPageVisible } = require('../services/contentVisibility');
const { origin, languageCodes, staticPaths, localizedUrl, languageFromSearch } = require('../seo/site');
const router = express.Router();
const integrations = Object.fromEntries(Object.keys(languageCodes).map(language => [language, require(`../../../client/src/locales/integrations/${language}.json`)]));
const interfaces = Object.fromEntries(Object.keys(languageCodes).map(language => [language, require(`../../../client/src/locales/${language}.json`)]));
const names = { '/': 'common.home', '/car-service': 'nav.carService', '/websites': 'nav.websites', '/auto-dismantling': 'nav.dismantling', '/tecdoc-license': 'nav.tecdoc', '/faq': 'nav.faq', '/contact': 'nav.contacts', '/privacy-policy': 'common.privacy' };
const plain = text => String(text).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const markdown = text => plain(text).replace(/[\[\]\\]/g, '\\$&');
function pageLabel(path, language, content) {
  return path.startsWith('/integrations/') ? (content.integration_pages?.pages?.[path.split('/').pop()] ?? integrations[language].pages[path.split('/').pop()])?.title ?? path : content.ui[names[path]] ?? interfaces[language][names[path]] ?? path;
}
const seoKeys = { '/': 'home', '/car-service': 'car_service', '/websites': 'websites', '/auto-dismantling': 'autoshrot', '/tecdoc-license': 'tecdoc', '/faq': 'faq', '/contact': 'contacts', '/privacy-policy': 'privacy_policy' };
const languageNames = { ua: 'Українська', en: 'English', pl: 'Polski', cz: 'Čeština', sk: 'Slovenčina' };
/** The page's own meta description, when the CMS provides one. */
function pageDescription(path, content) {
  const seo = path.startsWith('/integrations/') ? content.seo?.integrations?.[path.split('/').pop()] : content.seo?.[seoKeys[path]];
  return seo?.description ? `: ${plain(seo.description)}` : '';
}
const billing = { monthly: ' per month', yearly: ' per year', one_time: ' one-time' };
const money = (value, currency) => (/^[A-Za-z]{3}$/.test(currency) ? `${value} ${currency}` : `${currency}${value}`);
/** Facts assistants are asked about most. All come from the published catalog, as on the pages. */
function factLines(content, language) {
  const lines = [];
  const audience = content.homepage.vortex_audience_section;
  if (audience?.cards?.length && audience.visible !== false) lines.push('## Who it is for', '', ...audience.cards.map(card => `- ${plain(card.title)}: ${plain(card.description)}`), '');
  const features = content.homepage.why_vortex_section;
  if (features?.cards?.length && features.visible !== false) lines.push('## Key features', '', ...features.cards.map(card => `- ${plain(card.title)}: ${plain(card.description)}`), '');
  const price = content.settings.pricing_calculator;
  if (Number.isFinite(price?.base_monthly_price)) {
    const currency = plain(price.currency ?? '');
    lines.push('## Pricing', '',
      `- Vortex CRM: ${money(price.base_monthly_price, currency)} per month for ${price.default_manager_count} manager accounts and ${price.default_store_count} store`,
      `- Each additional manager account or store: ${money(price.increment, currency)} per month`,
      ...(price.integrations || []).map(item => `- Integration ${plain(item.label)}: ${money(item.price, currency)}${billing[item.billing_period] ?? ''}`));
    if (price.included_features?.length) lines.push(`- Included: ${price.included_features.map(plain).join('; ')}`);
    const plans = content.websites?.pricing;
    if (plans?.visible !== false) for (const plan of plans?.tariffs || []) {
      const note = plan.extra_payments_note ? ` (${plain(plan.extra_payments_note)})` : '';
      lines.push(`- Website plan ${plain(plan.name)}: ${plan.billing_type === 'free' ? 'free' : `${money(plan.price, plain(plan.currency ?? ''))}${billing[plan.billing_type] ?? ''}`}${note}`);
    }
    lines.push(`- Calculator: ${localizedUrl('/', language)}#pricing`, '');
  }
  return lines;
}
function contactLines(content, language) {
  const lines = ['## Contact', '', localizedUrl('/contact', language), ''];
  for (const worker of content.contacts.workers) {
    const email = worker.messenger_links?.email?.replace(/^mailto:/, '');
    lines.push(`- ${plain(worker.contact_topic)}: ${plain(worker.full_name)}, ${plain(worker.phone)}${email ? `, ${plain(email)}` : ''}`);
  }
  return [...lines, ''];
}
const robots = `# Public pages and their language variants are crawlable.\nUser-agent: *\nAllow: /\nDisallow: /api/\n\n# Search/retrieval bots use the same public-content rules.\nUser-agent: OAI-SearchBot\nUser-agent: Claude-SearchBot\nUser-agent: PerplexityBot\nAllow: /\nDisallow: /api/\n\nSitemap: ${origin}/sitemap.xml\n`;
router.get('/robots.txt', (req, res) => res.type('text/plain').set('Cache-Control', 'public, max-age=3600').send(robots));
router.get(['/llms.txt', '/llms-full.txt'], async (req, res, next) => {
  try {
    const language = languageFromSearch(new URL(req.originalUrl, origin).search);
    const catalog = await contentService.fetchContent();
    const content = catalog[language];
    const copy = content.integration_pages ?? integrations[language];
    const lines = ['# Vortex', '', `> ${plain(content.homepage.subtitle)}`, '', 'Vortex is business management software for auto parts stores, workshops and vehicle dismantlers. This public guide points to the same pages and facts available to human visitors.', '', `Canonical origin: ${origin}`, `Current language: ${languageCodes[language]}`, `Sitemap: ${origin}/sitemap.xml`, '', ...factLines(content, language), '## Pages', ''];
    for (const path of publicPaths(content, staticPaths)) lines.push(`- [${markdown(pageLabel(path, language, content))}](${localizedUrl(path, language)})${pageDescription(path, content)}`);
    lines.push('', '## Language editions', '');
    for (const [code, tag] of Object.entries(languageCodes)) lines.push(`- [${languageNames[code] ?? tag}](${localizedUrl('/', code)})`);
    lines.push('', '## API integrations', '', plain(content.homepage.integrations_catalog_section.section_description), '');
    for (const card of content.homepage.integrations_catalog_section.visible === false ? [] : content.homepage.integrations_catalog_section.cards) {
      if (!isPageVisible(content, card.link_href)) continue;
      lines.push(`### ${plain(card.title)}`, '', localizedUrl(card.link_href, language), ...card.features.map(feature => `- ${plain(feature)}`), '');
      if (req.path === '/llms-full.txt') {
        const detail = copy.pages[card.link_href.split('/').pop()];
        if (!detail || detail.visible === false) continue;
        lines.push(plain(detail.lead), '');
        for (const section of detail.sections) lines.push(`#### ${plain(section.title)}`, ...section.paragraphs.map(plain), ...(section.items || []).map(item => `- ${plain(item)}`), '');
        for (const link of detail.links || []) lines.push(`- [${markdown(link.label)}](${link.href})`);
      }
    }
    if (req.path === '/llms-full.txt') {
      lines.push('## Frequently asked questions', '');
      for (const item of content.FAQ) lines.push(`### ${plain(item.topic)}`, plain(item.answer), '');
    }
    lines.push(...contactLines(content, language), '## Reading guide', '', 'Follow the canonical page links for current product details, prices and partner offers. Demo blog content is marked noindex and is not a product claim. API endpoints and form submission data are not public documentation.', '', `Expanded public overview: ${localizedUrl('/llms-full.txt', language)}`, '');
    res.type('text/plain').set({ 'Cache-Control': req.cmsPreview ? 'private, no-store' : 'public, max-age=300', 'Content-Language': languageCodes[language], 'X-Robots-Tag': req.cmsPreview ? 'noindex, nofollow, noarchive' : 'noindex, follow' }).send(lines.join('\n'));
  } catch (error) { next(error); }
});
module.exports = router;
