import { CmsWebsitePage } from './cms/CmsPages';
import ChevronCircle from '../components/default/ChevronCircle';
import { useState } from 'react';
import Link from '../components/default/LocalizedLink';
import TrialRequestComponent from '../components/TrialRequestComponent';
import { useI18n } from '../context/ContentContext';
import {
  getWebsiteServiceKey, isWebsiteServiceIncluded,
  WEBSITE_EXAMPLES, WEBSITE_PLANS, WEBSITE_SERVICES, websiteExampleImage,
} from '../data/websitePlans';
import type { WebsitePackage } from '../data/websitePlans';
import SliderControls from '../components/default/SliderControls';
import { useScrollGallery } from '../utils/useScrollGallery';
import { imageSize } from '../utils/imageSize';

function LegacyWebsiteDevelopmentPage() {
  const { content, t } = useI18n();
  const overview = content?.homepage.website_development_section;
  const [selectedPackage, setSelectedPackage] = useState<WebsitePackage | undefined>();
  const gallery = useScrollGallery();
  const selectedPlan = WEBSITE_PLANS.find((plan) => plan.id === selectedPackage);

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

        {overview && <section className="websites-overview" aria-labelledby="websites-heading">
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
                {...imageSize(overview.website_image_src)}
                alt={overview.website_image_alt ?? t('website.alt')}
                decoding="async"
              />}
            </div>
            <div className="websites-overview-details">
              <div className="websites-description websites-panel">
                {overview.description_paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
              </div>
              <div className="websites-benefits">
                {overview.benefit_groups.map((group) => (
                  <div className="websites-benefit websites-panel" key={group.image_src}>
                    <ul>
                      {group.items.map((item) => <li key={item}>{item}</li>)}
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
        <section className="websites-examples" aria-labelledby="websites-examples-heading">
          <header className="websites-examples-header">
            <h2 id="websites-examples-heading" className="websites-section-title">{t('websites.examplesTitle')}</h2>
            <SliderControls
              onPrevious={() => gallery.scroll(-1)}
              onNext={() => gallery.scroll(1)}
              previousDisabled={gallery.position.atStart}
              nextDisabled={gallery.position.atEnd}
              controls="websites-gallery"
            />
          </header>
          <div className="websites-gallery" id="websites-gallery" ref={gallery.ref} onScroll={gallery.onScroll}>
            {WEBSITE_EXAMPLES.map((example) => (
              <article className="websites-example" key={example.id}>
                <div className="websites-preview">
                  <img src={websiteExampleImage(example.id)} alt={t('websites.preview', { name: example.name })} width="1280" height="2000" loading="lazy" decoding="async" draggable={false} />
                </div>
                <div className="websites-example-badges">
                  <span className="websites-template-badge">{t('websites.paidTemplate')}</span>
                  <span className="websites-price-badge">{t('websites.examplePrice', { price: `$${example.price}` })}</span>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="websites-pricing" id="pricing" aria-labelledby="websites-pricing-heading">
          <header className="websites-pricing-intro">
            <h2 id="websites-pricing-heading" className="websites-section-title">{t('websites.plansTitle')}</h2>
            <p>{t('websites.plansDescription')}</p>
          </header>
          <div className="website-plans-grid">
            {WEBSITE_PLANS.map((plan) => (
              <article className={`website-plan website-plan-${plan.id}${selectedPackage === plan.id ? ' is-selected' : ''}`} key={plan.id} aria-labelledby={`website-plan-${plan.id}`}>
                <header className="website-plan-heading">
                  <h3 id={`website-plan-${plan.id}`}>{t(`websites.plan.${plan.id}`)}</h3>
                  <p className="website-plan-price"><strong>${plan.price}</strong>{plan.price > 0 && <span>({t('websites.oneTime')})</span>}</p>
                  <p className="website-plan-billing">{t(plan.price === 0 ? 'websites.noExtra' : 'websites.monthly')}</p>
                </header>
                <ul className="website-plan-features" role="list">
                  {WEBSITE_SERVICES.map((service) => {
                    const included = isWebsiteServiceIncluded(plan.id, service);
                    return (
                      <li className={included ? 'is-included' : ''} key={service}>
                        <span className="website-service-indicator" aria-hidden="true" />
                        <span>{t(`websites.services.${getWebsiteServiceKey(plan.id, service)}`)}<span className="websites-sr-only"> — {t(included ? 'websites.included' : 'websites.notIncluded')}</span></span>
                      </li>
                    );
                  })}
                </ul>
                <button className="website-plan-choose" type="button" onClick={() => choosePackage(plan.id)} aria-describedby={`website-plan-${plan.id}`}>
                  {t('websites.choose')}
                  <ChevronCircle />
                </button>
              </article>
            ))}
          </div>
        </section>

        <TrialRequestComponent totalSum={selectedPlan?.price ?? 0} showCalculatedPrice={false} websitePackage={selectedPackage} />
      </div>
    </div>
  );
}

export default function WebsiteDevelopmentPage() { const {content}=useI18n(); return content?.websites ? <CmsWebsitePage data={content.websites}/> : <LegacyWebsiteDevelopmentPage/>; }
