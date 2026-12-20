import { MissingPage } from './cms/CmsPages';
import ChevronCircle from '../components/default/ChevronCircle';
import Link from '../components/default/LocalizedLink';
import TrialRequestComponent from '../components/TrialRequestComponent';
import { useI18n } from '../context/ContentContext';
import type { CmsTecdoc } from '../types/cmsContent';
import { responsiveImage } from '../utils/imageSize';
import type { ReactNode } from 'react';

type Section = CmsTecdoc['sections'][number];
type Statistic = { value: string; suffix?: string; label: string };

const catalogStatistics = [
  { value: '25+', key: 'experience' },
  { value: '140+', key: 'countries' },
  { value: '41+', key: 'languages' },
  { value: '900+', key: 'brands' },
  { value: '400', key: 'references', suffix: 'million' },
  { value: '8.8', key: 'articles', suffix: 'million' },
  { value: '9600+', key: 'groups' },
  { value: '160+', key: 'vehicles', suffix: 'thousand' },
];

/** The page as it was before the CMS took it over: the same shape the CMS fills in. */
function builtInPage(t: (key: string) => string): CmsTecdoc {
  return {
    visible: true,
    hero: {
      eyebrow: 'TecDoc Web Catalog 3.0', title: `Vortex — ${t('tecdoc.heroTitle')}`, subtitle: t('tecdoc.heroDescription'),
      image: '', image_alt: '',
      cta_text: t('tecdoc.buyLicense'), cta_target: '#trial-request',
      secondary_cta_text: t('tecdoc.featuresLink'), secondary_cta_target: '#tecdoc-features',
      details: [t('tecdoc.officialReseller'), t('tecdoc.trialBadge'), 'TecDoc + TecRMI'],
    },
    stats: [],
    sections: [
      { id: 'tecdoc-about', title: t('tecdoc.aboutTitle'), description: '', items: [], image: '', image_alt: '', button_text: '', button_target: '', blocks: [
        { id: 'catalog', title: 'TecDoc Web', paragraphs: [t('tecdoc.aboutCatalog'), t('tecdoc.aboutSearch')] },
        { id: 'vortex', title: t('tecdoc.whyVortex'), paragraphs: [t('tecdoc.resellerDescription'), t('tecdoc.expertiseDescription'), t('tecdoc.dataDescription')] },
      ] },
      { id: 'tecdoc-features', eyebrow: 'TecDoc', title: t('tecdoc.catalogTitle'), description: t('tecdoc.catalogDescription'), items: [],
        image: '/imgs/tecdoc/tecdoc-parts.png', image_alt: t('tecdoc.catalogImageAlt'), button_text: '', button_target: '' },
      { id: 'tecdoc-rmi', eyebrow: 'TecRMI', title: t('tecdoc.rmiTitle'), description: t('tecdoc.rmiDescription'),
        items: ['maintenance', 'parts', 'labour', 'instructions'].map((feature) => t(`tecdoc.rmi.${feature}`)),
        image: '/imgs/tecdoc/tecdoc-screenshot.png', image_alt: t('tecdoc.rmiImageAlt'), button_text: '', button_target: '' },
    ],
    license: { visible: true, eyebrow: '', price: 0, currency: '', billing_type: '', price_period: '', payment_terms: '', trial_terms: '', trial_badge: '' },
    cta: { title: '', text: '', button_text: '', button_target: '' },
  };
}

/** A same-page anchor stays a plain link, so it scrolls instead of navigating. */
function Target({ to, className, children }: { to: string; className: string; children: ReactNode }) {
  return to.startsWith('#') ? <a className={className} href={to}>{children}</a> : <Link className={className} to={to}>{children}</Link>;
}

function SectionImage({ src, alt }: { src: string; alt: string }) {
  return src ? <div className="tecdoc-feature-image"><img src={src} alt={alt} {...responsiveImage(src, 'auto, (max-width: 768px) 100vw, 50vw')} loading="lazy" /></div> : null;
}

function SectionButton({ section }: { section: Section }) {
  return section.button_target ? <Target className="tecdoc-secondary-link" to={section.button_target}>{section.button_text}</Target> : null;
}

/** "Vortex — official reseller" keeps "Vortex —" on its own line, as the design has it. */
function HeroTitle({ title }: { title: string }) {
  const split = title.match(/^(.+?—)\s*(.+)$/);
  return <h1 id="tecdoc-heading">{split ? <><span>{split[1]}</span>{split[2]}</> : title}</h1>;
}

function Statistics({ items }: { items: Statistic[] }) {
  return (
    <dl className="tecdoc-statistics">
      {items.map((statistic) => (
        <div key={statistic.label}>
          <dt>{statistic.label}</dt>
          <dd>{statistic.value}{statistic.suffix && <small>{statistic.suffix}</small>}</dd>
        </div>
      ))}
    </dl>
  );
}

// Each CMS section is drawn the way the design draws that kind of block:
// with sub-blocks as the "about" grid, with a list as the TecRMI block, otherwise as an illustrated intro.
function PageSection({ section, statistics }: { section: Section; statistics?: Statistic[] }) {
  const heading = `${section.id}-heading`;
  if (section.blocks?.length) return (
    <section className="tecdoc-about" aria-labelledby={heading}>
      <h2 id={heading}>{section.title}</h2>
      {section.description && <p>{section.description}</p>}
      <div className="tecdoc-about-grid">
        {section.blocks.map((block) => (
          <article className={`tecdoc-about-${block.id}`} key={block.id}>
            <h3>{block.title}</h3>
            {block.paragraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
          </article>
        ))}
      </div>
      <SectionButton section={section} />
    </section>
  );
  if (section.items.length) return (
    <section className="tecdoc-rmi" aria-labelledby={heading}>
      <div className="tecdoc-rmi-copy">
        {section.eyebrow && <p className="tecdoc-eyebrow">{section.eyebrow}</p>}
        <h2 id={heading}>{section.title}</h2>
        <p>{section.description}</p>
        <ul>
          {section.items.map((item, index) => <li key={index}>{item}</li>)}
        </ul>
        <SectionButton section={section} />
      </div>
      <SectionImage src={section.image} alt={section.image_alt} />
    </section>
  );
  return (
    <section className="tecdoc-features" id={section.id} aria-labelledby={heading}>
      <div className="tecdoc-feature-intro">
        <SectionImage src={section.image} alt={section.image_alt} />
        <header>
          {section.eyebrow && <p className="tecdoc-eyebrow">{section.eyebrow}</p>}
          <h2 id={heading}>{section.title}</h2>
          <p>{section.description}</p>
        </header>
      </div>
      {statistics && <Statistics items={statistics} />}
      <SectionButton section={section} />
    </section>
  );
}

export default function TecDocLicensePage() {
  const { t, content } = useI18n();
  const page = content?.tecdoc ?? builtInPage(t);
  if (!page.visible) return <MissingPage />;
  const { hero } = page;
  // CMS keeps "+" and the "million" word in one suffix; the design shows "+" next to the number.
  const statistics: Statistic[] = content?.tecdoc
    ? page.stats.map(({ value, suffix, label }) => {
      const plus = suffix.trim().startsWith('+');
      return { value: `${value}${plus ? '+' : ''}`, suffix: (plus ? suffix.trim().slice(1) : suffix).trim(), label };
    })
    : catalogStatistics.map((statistic) => ({ value: statistic.value, suffix: statistic.suffix && t(`tecdoc.${statistic.suffix}`), label: t(`tecdoc.stat.${statistic.key}`) }));
  // The statistics belong under the first illustrated intro, the catalogue block.
  const statisticsIndex = page.sections.findIndex((section) => !section.blocks?.length && !section.items.length);

  return (
    <div className="tecdoc-page">
      <div className="tecdoc-light-content">
        <nav className="tecdoc-breadcrumbs" aria-label={t('common.breadcrumbs')}>
          <ol>
            <li><Link to="/">{t('common.home')}</Link></li>
            <li aria-hidden="true">/</li>
            <li aria-current="page">{t('nav.tecdoc')}</li>
          </ol>
        </nav>

        <section className="tecdoc-hero" aria-labelledby="tecdoc-heading">
          <p className="tecdoc-eyebrow">{hero.eyebrow}</p>
          <HeroTitle title={hero.title} />
          <p className="tecdoc-hero-description">{hero.subtitle}</p>
          <div className="tecdoc-hero-actions">
            {hero.cta_target && <Target className="tecdoc-primary-link" to={hero.cta_target}>{hero.cta_text}<ChevronCircle /></Target>}
            {hero.secondary_cta_target && <Target className="tecdoc-secondary-link" to={hero.secondary_cta_target}>{hero.secondary_cta_text}<span aria-hidden="true">↓</span></Target>}
          </div>
          <div className="tecdoc-hero-details">
            {hero.details.map((detail, index) => <span key={index}>{detail}</span>)}
          </div>
          {hero.image && <img src={hero.image} alt={hero.image_alt} {...responsiveImage(hero.image, '(max-width: 768px) 100vw, 50vw')} />}
        </section>

        {page.sections.map((section, index) => (
          <PageSection key={section.id} section={section} statistics={index === statisticsIndex ? statistics : undefined} />
        ))}
        {statisticsIndex < 0 && statistics.length > 0 && <Statistics items={statistics} />}
      </div>

      <div className="tecdoc-bottom-transition" aria-hidden="true" />
      <TrialRequestComponent totalSum={0} requestedProduct="tecdoc" showCalculatedPrice={false} />
    </div>
  );
}
