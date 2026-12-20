import ChevronCircle from '../components/default/ChevronCircle';
import { useEffect, useState } from 'react';
import Link from '../components/default/LocalizedLink';
import TrialRequestComponent from '../components/TrialRequestComponent';
import { useI18n } from '../context/ContentContext';
import {
  getWebsiteServiceKey, isWebsiteServiceIncluded,
  WEBSITE_EXAMPLES, WEBSITE_PLANS, WEBSITE_SERVICES, websiteExampleImage,
} from '../data/websitePlans';
import type { WebsitePackage } from '../data/websitePlans';
import type { CmsWebsites } from '../types/cmsContent';
import SliderControls from '../components/default/SliderControls';
import { useScrollGallery } from '../utils/useScrollGallery';
import { responsiveImage } from '../utils/imageSize';
import { formatCmsPrice } from '../utils/cmsContent';

/** The page as it was before the CMS took it over: the same shape the CMS fills in. */
function builtInPage(t: (key: string, values?: Record<string, string | number>) => string): CmsWebsites {
  return {
    gallery: {
      visible: true,
      section_title: t('websites.examplesTitle'),
      items: WEBSITE_EXAMPLES.map((example) => ({
        id: example.id, image: websiteExampleImage(example.id), title: example.name,
        alt: t('websites.preview', { name: example.name }), template: t('websites.paidTemplate'), url: '',
      })),
    },
    pricing: {
      visible: true,
      section_title: t('websites.plansTitle'),
      section_description: t('websites.plansDescription'),
      tariffs: WEBSITE_PLANS.map((plan) => ({
        id: plan.id, name: t(`websites.plan.${plan.id}`), price: plan.price, currency: 'USD',
        billing_type: plan.price === 0 ? 'free' : 'one_time',
        extra_payments_note: t(plan.price === 0 ? 'websites.noExtra' : 'websites.monthly'),
        cta_text: t('websites.choose'),
      })),
      services: WEBSITE_SERVICES.map((service) => ({
        id: service,
        text: t(`websites.services.${service}`),
        plans: Object.fromEntries(WEBSITE_PLANS.map((plan) => [plan.id, {
          included: Boolean(isWebsiteServiceIncluded(plan.id, service)),
          note: '',
          text: t(`websites.services.${getWebsiteServiceKey(plan.id, service)}`),
        }])),
      })),
    },
  };
}

// The CMS has no price for a gallery example yet, so the badge comes from the built-in list by example ID.
const examplePrice = (id: string) => WEBSITE_EXAMPLES.find((example) => example.id === id)?.price;

function WebsiteDevelopmentPage() {
  const { content, t, language } = useI18n();
  const overview = content?.homepage.website_development_section;
  const page = content?.websites ?? builtInPage(t);
  const { gallery, pricing } = page;
  const [selectedPackage, setSelectedPackage] = useState<WebsitePackage | undefined>();
  const scrollGallery = useScrollGallery();
  const selectedPlan = pricing.tariffs.find((plan) => plan.id === selectedPackage);
  const price = (amount: number, currency: string) => currency === 'USD' ? <>${amount}</> : formatCmsPrice(amount, currency, language);
  const period = (billing: string) => billing === 'one_time' ? t('websites.oneTime') : billing === 'monthly' ? t('pricing.monthly') : '';

  // A tariff the editor removed cannot stay selected.
  useEffect(() => {
    if (selectedPackage && !pricing.tariffs.some((plan) => plan.id === selectedPackage)) setSelectedPackage(undefined);
  }, [pricing.tariffs, selectedPackage]);

  const choosePackage = (plan: WebsitePackage) => {
    setSelectedPackage(plan);
    document.getElementById('trial-request')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="websites-page">
      <div className="websites-light-content">
        <nav className="websites-breadcrumbs" aria-label={t('common.breadcrumbs')}>
          <ol>
            <li><Link to="/">{t('common.home')}</Link></li>
            <li aria-hidden="true">/</li>
            <li aria-current="page">{t('nav.websites')}</li>
          </ol>
        </nav>

        {overview && overview.visible !== false && <section className="websites-overview" aria-labelledby="websites-heading">
          <header className="websites-intro websites-panel">
            <h1 id="websites-heading">{overview.heading}</h1>
            <p>{overview.gift_message}</p>
          </header>

          <div className="websites-overview-grid">
            <div className="websites-overview-preview websites-panel">
              {/* The same picture as the home page's website development block. */}
              {overview.website_image_src && <img
                className="websites-overview-image"
                src={overview.website_image_src}
                {...responsiveImage(overview.website_image_src, 'auto, (max-width: 768px) 100vw, 50vw')}
                alt={overview.website_image_alt ?? t('website.alt')}
                decoding="async"
              />}
            </div>
            <div className="websites-overview-details">
              <div className="websites-description websites-panel">
                {overview.description_paragraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
              </div>
              <div className="websites-benefits">
                {overview.benefit_groups.map((group, index) => (
                  <div className="websites-benefit websites-panel" key={index}>
                    <ul>
                      {group.items.map((item, itemIndex) => <li key={itemIndex}>{item}</li>)}
                    </ul>
                    {group.note && <small>{group.note}</small>}
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="websites-upgrade websites-panel"><p>{overview.upgrade_message}</p></div>
        </section>}
      </div>

      <div className="websites-transition" aria-hidden="true" />

      <div className="websites-dark-content">
        {gallery.visible && <section className="websites-examples" aria-labelledby="websites-examples-heading">
          <header className="websites-examples-header">
            <h2 id="websites-examples-heading" className="websites-section-title">{gallery.section_title}</h2>
            <SliderControls
              onPrevious={() => scrollGallery.scroll(-1)}
              onNext={() => scrollGallery.scroll(1)}
              previousDisabled={scrollGallery.position.atStart}
              nextDisabled={scrollGallery.position.atEnd}
              controls="websites-gallery"
            />
          </header>
          <div className="websites-gallery" id="websites-gallery" ref={scrollGallery.ref} onScroll={scrollGallery.onScroll}>
            {gallery.items.filter((example) => example.image).map((example) => {
              const preview = (
                <div className="websites-preview">
                  <img src={example.image} alt={example.alt} {...responsiveImage(example.image, 'auto, (max-width: 768px) 100vw, 50vw')} loading="lazy" decoding="async" draggable={false} />
                </div>
              );
              const examplePriceValue = examplePrice(example.id);
              return (
                <article className="websites-example" key={example.id}>
                  {example.url ? <Link to={example.url}>{preview}</Link> : preview}
                  <div className="websites-example-badges">
                    {example.template && <span className="websites-template-badge">{example.template}</span>}
                    {examplePriceValue !== undefined && <span className="websites-price-badge">{t('websites.examplePrice', { price: `$${examplePriceValue}` })}</span>}
                  </div>
                </article>
              );
            })}
          </div>
        </section>}

        {pricing.visible && <section className="websites-pricing" id="pricing" aria-labelledby="websites-pricing-heading">
          <header className="websites-pricing-intro">
            <h2 id="websites-pricing-heading" className="websites-section-title">{pricing.section_title}</h2>
            <p>{pricing.section_description}</p>
          </header>
          <div className="website-plans-grid">
            {pricing.tariffs.map((plan) => (
              <article className={`website-plan website-plan-${plan.id}${selectedPackage === plan.id ? ' is-selected' : ''}`} key={plan.id} aria-labelledby={`website-plan-${plan.id}`}>
                <header className="website-plan-heading">
                  <h3 id={`website-plan-${plan.id}`}>{plan.name}</h3>
                  <p className="website-plan-price"><strong>{price(plan.price, plan.currency)}</strong>{plan.price > 0 && period(plan.billing_type) && <span>({period(plan.billing_type)})</span>}</p>
                  <p className="website-plan-billing">{plan.extra_payments_note}</p>
                </header>
                <ul className="website-plan-features" role="list">
                  {pricing.services.map((service) => {
                    const cell = service.plans[plan.id];
                    const included = Boolean(cell?.included);
                    return (
                      <li className={included ? 'is-included' : ''} key={service.id}>
                        <span className="website-service-indicator" aria-hidden="true" />
                        <span>{cell?.text || service.text}{cell?.note && <small> — {cell.note}</small>}<span className="websites-sr-only"> — {t(included ? 'websites.included' : 'websites.notIncluded')}</span></span>
                      </li>
                    );
                  })}
                </ul>
                <button className="website-plan-choose" type="button" onClick={() => choosePackage(plan.id)} aria-describedby={`website-plan-${plan.id}`}>
                  {plan.cta_text}
                  <ChevronCircle />
                </button>
              </article>
            ))}
          </div>
        </section>}

        <TrialRequestComponent totalSum={selectedPlan?.price ?? 0} showCalculatedPrice={false} websitePackage={selectedPackage} />
      </div>
    </div>
  );
}

export default WebsiteDevelopmentPage;
