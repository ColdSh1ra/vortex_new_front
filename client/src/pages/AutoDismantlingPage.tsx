import ChevronCircle from '../components/default/ChevronCircle';
import Link from '../components/default/LocalizedLink';
import TrialRequestComponent from '../components/TrialRequestComponent';
import { useI18n } from '../context/ContentContext';
import type { CmsAutoshrot } from '../types/cmsContent';
import { imageSize } from '../utils/imageSize';
import type { ReactNode } from 'react';

const vehicleFields = ['vin', 'year', 'engine', 'body', 'fuel', 'cost'];
const methods = ['manual', 'diagram', 'groups'];
const activePoints = ['data', 'cost', 'earnings', 'parts'];
const activeSteps = ['card', 'parts', 'result'];

// Vector illustrations. The previous 3D renders are still in the same folder:
// set USE_RASTER_ART to true to switch back to them.
const USE_RASTER_ART = false;
const art = USE_RASTER_ART ? {
  hero: { src: '/imgs/auto-dismantling/dismantling-car-premium.png', width: 1536, height: 1024 },
  record: { src: '/imgs/auto-dismantling/vehicle-record-premium.png', width: 1199, height: 1312 },
  parts: { src: '/imgs/auto-dismantling/parts-catalog-premium.png', width: 1536, height: 1024 },
} : {
  hero: { src: '/imgs/auto-dismantling/dismantling-car.svg', width: 684, height: 480 },
  record: { src: '/imgs/auto-dismantling/vehicle-record.svg', width: 420, height: 530 },
  parts: { src: '/imgs/auto-dismantling/parts-catalog.svg', width: 480, height: 384 },
};
const artSize = (src: string) => Object.values(art).find((item) => item.src === src) ?? imageSize(src);

// Page parts the navigation and old links point to, and the element IDs the page gives them.
const sectionIds: Record<string, string> = { car: 'dismantling-vehicle', statuses: 'dismantling-statuses', removal: 'dismantling-parts' };

/** The page as it was before the CMS took it over: the same shape the CMS fills in. */
function builtInPage(t: (key: string) => string): CmsAutoshrot {
  return {
    hero: {
      visible: true, eyebrow: t('dismantling.eyebrow'), title: t('dismantling.title'), slogan: t('dismantling.tagline'),
      intro: t('dismantling.intro'), cta_text: t('common.tryFree'), cta_target: '#trial-request', image: art.hero.src, image_alt: '',
    },
    navigation: {
      visible: true, label: t('dismantling.contents'),
      items: [['car', 'vehicle'], ['statuses', 'statuses'], ['removal', 'parts']].map(([target, key]) => ({ label: t(`dismantling.${key}.label`), target })),
    },
    car: {
      visible: true, eyebrow: t('dismantling.vehicle.label'), title: t('dismantling.vehicle.title'), description: t('dismantling.vehicle.description'),
      image: art.record.src, image_alt: '',
      characteristics: vehicleFields.map((field) => t(`dismantling.field.${field}`)),
      benefits: ['earnings', 'inventory'].map((benefit) => ({ title: t(`dismantling.${benefit}.title`), description: t(`dismantling.${benefit}.description`) })),
    },
    statuses: {
      visible: true, eyebrow: t('dismantling.statuses.label'), title: t('dismantling.statuses.title'), description: t('dismantling.statuses.description'),
      items: ['active', 'archived'].map((status) => ({
        name: t(`dismantling.${status}.label`), card_title: t(`dismantling.${status}.title`), card_description: t(`dismantling.${status}.description`),
      })),
    },
    removal: {
      visible: true, eyebrow: t('dismantling.parts.label'), title: t('dismantling.parts.title'), description: t('dismantling.parts.description'),
      image: art.parts.src, image_alt: '',
      methods: methods.map((method) => ({ title: t(`dismantling.method.${method}.title`), description: t(`dismantling.method.${method}.description`) })),
    },
    workflow: {
      visible: true, title: t('dismantling.workflow.title'),
      steps: ['vehicle', 'catalog', 'part'].map((step) => t(`dismantling.workflow.${step}`)),
      note: t('dismantling.workflow.example'),
    },
    anchor_aliases: {},
  };
}

function Art({ src, alt, priority }: { src: string; alt: string; priority?: boolean }) {
  if (!src) return null;
  const size = artSize(src);
  return <img src={src} alt={alt} width={size.width} height={size.height} {...(priority ? { fetchPriority: 'high' as const } : { loading: 'lazy' as const })} />;
}

/** A same-page anchor stays a plain link, so it scrolls instead of navigating. */
function CallToAction({ to, children }: { to: string; children: ReactNode }) {
  return to.startsWith('#') ? <a className="dismantling-cta" href={to}>{children}</a> : <Link className="dismantling-cta" to={to}>{children}</Link>;
}

export default function AutoDismantlingPage() {
  const { t, content } = useI18n();
  const page = content?.autoshrot ?? builtInPage(t);
  const { hero, navigation, car, statuses, removal, workflow } = page;
  const active = statuses.items[0];

  return (
    <div className="dismantling-page">
      <div className="dismantling-light-content">
        <nav className="dismantling-breadcrumbs" aria-label={t('common.breadcrumbs')}>
          <ol>
            <li><Link to="/">{t('common.home')}</Link></li>
            <li aria-hidden="true">/</li>
            <li aria-current="page">{t('nav.dismantling')}</li>
          </ol>
        </nav>

        {hero.visible && <section className="dismantling-hero" aria-labelledby="dismantling-heading">
          <div className="dismantling-hero-copy">
            <p className="dismantling-eyebrow">{hero.eyebrow}</p>
            <h1 id="dismantling-heading">{hero.title}<span>{hero.slogan}</span></h1>
            <p className="dismantling-lead">{hero.intro}</p>
            {hero.cta_target && <CallToAction to={hero.cta_target}>
              {hero.cta_text}
              <ChevronCircle />
            </CallToAction>}
          </div>
          <div className="dismantling-hero-art">
            <Art src={hero.image} alt={hero.image_alt} priority />
          </div>
        </section>}

        {navigation.visible && <nav className="dismantling-section-links" aria-label={navigation.label}>
          {navigation.items.map((item, index) => {
            const label = <>
              <span className="dismantling-section-number" aria-hidden="true">0{index + 1}/</span>
              {item.label}
              <span aria-hidden="true">↓</span>
            </>;
            return sectionIds[item.target]
              ? <a key={item.target} href={`#${sectionIds[item.target]}`}>{label}</a>
              : <Link key={`${item.target}-${index}`} to={item.target}>{label}</Link>;
          })}
        </nav>}

        {car.visible && <section className="dismantling-vehicle" id={sectionIds.car} aria-labelledby="dismantling-vehicle-heading">
          <div className="dismantling-record-art">
            <Art src={car.image} alt={car.image_alt} />
          </div>
          <div className="dismantling-vehicle-copy">
            <p className="dismantling-eyebrow">01 / {car.eyebrow}</p>
            <h2 id="dismantling-vehicle-heading">{car.title}</h2>
            <p>{car.description}</p>
            <ul className="dismantling-fields">
              {car.characteristics.map((field, index) => <li key={index}>{field}</li>)}
            </ul>
          </div>
          <div className="dismantling-vehicle-benefits">
            {car.benefits.map((benefit, index) => (
              <article key={index}>
                <h3>{benefit.title}</h3>
                <p>{benefit.description}</p>
              </article>
            ))}
          </div>
        </section>}

        {statuses.visible && <section className="dismantling-statuses" id={sectionIds.statuses} aria-labelledby="dismantling-statuses-heading">
          <header className="dismantling-section-intro">
            <p className="dismantling-eyebrow">02 / {statuses.eyebrow}</p>
            <h2 id="dismantling-statuses-heading">{statuses.title}</h2>
            <p>{statuses.description}</p>
          </header>
          {/* The CMS edits the active status card; its details, points and steps are not in the CMS yet. */}
          {active && <article className="dismantling-active">
            <div className="dismantling-active-copy">
              <span className="dismantling-status-label"><span aria-hidden="true" />{active.name}</span>
              <h3>{active.card_title}</h3>
              <p>{active.card_description}</p>
              <p>{t('dismantling.active.details')}</p>
            </div>
            <div className="dismantling-active-points">
              <h4>{t('dismantling.active.points.title')}</h4>
              <ul>
                {activePoints.map((point) => <li key={point}>{t(`dismantling.active.point.${point}`)}</li>)}
              </ul>
            </div>
          </article>}
          <div className="dismantling-active-steps">
            <h3>{t('dismantling.active.steps.title')}</h3>
            <ol>
              {activeSteps.map((step) => (
                <li key={step}>
                  <h4>{t(`dismantling.active.step.${step}.title`)}</h4>
                  <p>{t(`dismantling.active.step.${step}.description`)}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>}
      </div>

      <div className="dismantling-transition" aria-hidden="true" />

      {(removal.visible || workflow.visible) && <section className="dismantling-parts" id={sectionIds.removal} aria-labelledby="dismantling-parts-heading">
        {removal.visible && <>
          <div className="dismantling-parts-intro">
            <header>
              <p className="dismantling-eyebrow">03 / {removal.eyebrow}</p>
              <h2 id="dismantling-parts-heading">{removal.title}</h2>
              <p>{removal.description}</p>
            </header>
            <Art src={removal.image} alt={removal.image_alt} />
          </div>

          <div className="dismantling-methods">
            {removal.methods.map((method, index) => (
              <article className="dismantling-method" key={index}>
                <span className="dismantling-method-number" aria-hidden="true">0{index + 1}/</span>
                <h3>{method.title}</h3>
                <p>{method.description}</p>
              </article>
            ))}
          </div>
        </>}

        {workflow.visible && <div className="dismantling-workflow">
          <h3>{workflow.title}</h3>
          <ol>
            {workflow.steps.map((step, index) => <li key={index}>{step}</li>)}
          </ol>
          <p>{workflow.note}</p>
        </div>}
      </section>}

      <TrialRequestComponent totalSum={0} showCalculatedPrice={false} />
    </div>
  );
}
