import ChevronCircle from '../components/default/ChevronCircle';
import { imageSize, responsiveImage } from '../utils/imageSize';
import type { CSSProperties } from 'react';
import { useParams } from 'react-router-dom';
import Link from '../components/default/LocalizedLink';
import { useI18n } from '../context/ContentContext';
import { API_INTEGRATIONS, getIntegrationCopy } from '../data/apiIntegrations';
import { blogText } from '../blog/copy';

function ChevronRight() {
  return <img className="chevron-right-icon" src="/icons/double-chevron-right.svg" alt="" width="20" height="20" />;
}

export default function IntegrationPage() {
  const { slug } = useParams<{ slug: string }>();
  const { content, language, t } = useI18n();
  const cms = content?.integration_pages;
  const copy = cms ?? getIntegrationCopy(language);
  const cmsPage = cms?.pages[slug ?? ''];
  // The page's layout (paired sections, step screenshots) comes from the built-in definition; the CMS edits its texts and images.
  const definition = API_INTEGRATIONS.find((item) => item.slug === slug);
  const integration = cms ? cms.visible && cmsPage?.visible ? {slug: cmsPage.slug, imageSrc: cmsPage.logo, images: definition?.images ?? [], sectionImageIndexes: [] as (number|null)[]} : undefined : definition;
  const page = cms ? cmsPage : integration ? copy.pages[integration.slug] : undefined;
  const cards = content?.homepage.integrations_catalog_section.cards ?? [];
  const card = integration ? cards.find((item) => item.link_href === `/integrations/${integration.slug}`) : undefined;

  if (!integration || !page) {
    return (
      <div className="integration-page integration-missing">
        <h1>{blogText(language, 'missing')}</h1>
        <Link className="integration-primary-link" to="/#integrations-catalog">{copy.back}<ChevronCircle /></Link>
      </div>
    );
  }

  const sectionImageIndexes = page.sections.map((_, index) => integration.sectionImageIndexes ? integration.sectionImageIndexes[index] : index);
  // Pairing is by position, so it only applies while both sections are there.
  const pairedSections = definition?.pairedSections?.every((index) => page.sections[index]) ? definition.pairedSections : undefined;
  const stepImageIndexes = definition?.stepImageIndexes ?? [];
  // The CMS has no fields for the steps yet: until it does, they come from the built-in copy.
  const steps = cmsPage?.steps ?? getIntegrationCopy(language).pages[integration.slug]?.steps;
  const openScreenshot = cms?.openScreenshot ?? getIntegrationCopy(language).openScreenshot;
  const stepItems = steps ? steps.items.map((step, index) => {
    const image = integration.images[stepImageIndexes[index]];
    const size: { width?: number; height?: number } = image ? imageSize(image) : {};
    return { ...step, image, wide: Boolean(size.width && size.height && size.width > size.height) };
  }) : [];
  const galleryImages = cmsPage ? cmsPage.gallery : integration.images.filter((_, index) => !sectionImageIndexes.includes(index) && !stepImageIndexes.includes(index)).map((image,index)=>({id:String(index),image,alt:page.title}));
  const sectionImage = (index: number) => {
    const cmsSection = cmsPage?.sections[index];
    const imageIndex = sectionImageIndexes[index];
    return cmsSection ? cmsSection.image : imageIndex == null ? undefined : integration.images[imageIndex];
  };
  const related = cms ? Object.values(cms.pages).filter(item=>item.visible).map(item=>({slug:item.slug,imageSrc:item.logo})) : API_INTEGRATIONS;

  return (
    <div className="integration-page">
      <div className="integration-light-content">
        <nav className="integration-breadcrumbs" aria-label={t('common.breadcrumbs')}>
          <ol>
            <li><Link to="/">{t('common.home')}</Link></li>
            <li aria-hidden="true">/</li>
            <li><Link to="/#integrations-catalog">{copy.label}</Link></li>
            <li aria-hidden="true">/</li>
            <li aria-current="page">{card?.title ?? page.title}</li>
          </ol>
        </nav>

        <section className="integration-hero" aria-labelledby="integration-heading">
          <div className="integration-hero-copy">
            <p className="integration-eyebrow">{copy.eyebrow}</p>
            <h1 id="integration-heading">{page.title}</h1>
            <p className="integration-lead">{page.lead}</p>
            <div className="integration-hero-actions">
              <Link className="integration-primary-link" to="/contact">{copy.connect}<ChevronCircle /></Link>
              <a className="integration-secondary-link" href="#integration-features">{copy.viewFeatures}<span aria-hidden="true">↓</span></a>
            </div>
          </div>
          <div className="integration-hero-logo">
            {integration.imageSrc && <img src={integration.imageSrc} alt={cmsPage?.logo_alt ?? card?.title ?? page.title} width="320" height="160" fetchPriority="high" />}
          </div>
        </section>

        <section className="integration-features" id="integration-features" aria-labelledby="integration-features-heading">
          <header className="integration-section-header">
            <p className="integration-eyebrow">Vortex + {card?.title ?? page.title}</p>
            <h2 id="integration-features-heading">{copy.featuresTitle}</h2>
          </header>
          {card && <ul className="integration-feature-grid">
            {card.features.map((feature, index) => (
              <li key={`${feature}-${index}`}>
                <span className="integration-feature-number" aria-hidden="true">{String(index + 1).padStart(2, '0')}/</span>
                <p>{feature}</p>
              </li>
            ))}
          </ul>}
        </section>

        <div className="integration-detail-sections">
          {page.sections.map((section, index) => {
            if (pairedSections && index === pairedSections[1]) return null;
            if (pairedSections && index === pairedSections[0]) {
              const pair = pairedSections.map((pairIndex) => ({ index: pairIndex, section: page.sections[pairIndex], image: sectionImage(pairIndex) }));
              const images = pair.filter((item) => item.image);
              return (
                <div className="integration-detail-pair" key={`pair-${index}`}>
                  <div className="integration-detail-pair-copy">
                    {pair.map(({ index: pairIndex, section: pairSection }) => (
                      <section aria-labelledby={`integration-detail-${pairIndex}`} key={pairIndex}>
                        <h2 id={`integration-detail-${pairIndex}`}>{pairSection.title}</h2>
                        <div className="integration-detail-copy">
                          {pairSection.paragraphs.map((paragraph, paragraphIndex) => <p key={`${paragraph}-${paragraphIndex}`}>{paragraph}</p>)}
                          {pairSection.items.length > 0 && <ul>{pairSection.items.map((item, itemIndex) => <li key={`${item}-${itemIndex}`}>{item}</li>)}</ul>}
                        </div>
                      </section>
                    ))}
                  </div>
                  {images.length > 0 && <div
                    className="integration-detail-pair-gallery"
                    // Column widths follow each screenshot's aspect ratio, so the screenshots in the row are the same height.
                    style={{ '--pair-columns': images.map(({ image }) => { const size: { width?: number; height?: number } = imageSize(image!); return size.width && size.height ? `minmax(0, ${(size.width / size.height).toFixed(3)}fr)` : 'minmax(0, 1fr)'; }).join(' ') } as CSSProperties}
                  >
                    {images.map(({ index: pairIndex, section: pairSection, image }) => (
                      <figure className="integration-detail-illustration" key={pairIndex}>
                        <a href={image} target="_blank" rel="noopener noreferrer" aria-label={pairSection.title}><img src={image} {...responsiveImage(image!, 'auto, (max-width: 768px) 100vw, 50vw')} alt={pairSection.title} loading="lazy" decoding="async" /></a>
                      </figure>
                    ))}
                  </div>}
                </div>
              );
            }
            const cmsSection = cmsPage?.sections[index];
            const image = sectionImage(index);
            const sectionId = cmsSection?.id ?? String(index);
            return (
              <section className={`integration-detail-section${image ? ' has-illustration' : ''}`} aria-labelledby={`integration-detail-${sectionId}`} key={sectionId}>
                <h2 id={`integration-detail-${sectionId}`}>{section.title}</h2>
                <div className="integration-detail-copy">
                  {section.paragraphs.map((paragraph, paragraphIndex) => <p key={`${paragraph}-${paragraphIndex}`}>{paragraph}</p>)}
                  {section.items.length > 0 && <ul>{section.items.map((item, itemIndex) => <li key={`${item}-${itemIndex}`}>{item}</li>)}</ul>}
                </div>
                {image && <figure className="integration-detail-illustration"><a href={image} target="_blank" rel="noopener noreferrer" aria-label={section.title}><img src={image} {...responsiveImage(image, 'auto, (max-width: 768px) 100vw, 50vw')} alt={cmsSection?.image_alt ?? section.title} loading="lazy" decoding="async" /></a></figure>}
              </section>
            );
          })}
        </div>

        {galleryImages.length > 0 && <div className="integration-screenshot-gallery">
          {galleryImages.filter(image=>image.image).map((image) => (
            <figure className="integration-detail-illustration" key={image.id ?? image.image}>
              <a href={image.image} target="_blank" rel="noopener noreferrer" aria-label={page.title}>
                <img src={image.image} {...responsiveImage(image.image, 'auto, (max-width: 768px) 100vw, 50vw')} alt={image.alt} loading="lazy" decoding="async" />
              </a>
            </figure>
          ))}
        </div>}

        {steps && <section className="integration-steps" aria-labelledby="integration-steps-heading">
          <header className="integration-steps-header">
            <h2 id="integration-steps-heading">{steps.title}</h2>
            <p>{steps.lead}</p>
          </header>
          <ol className="integration-steps-list">
            {stepItems.map((step, index) => (
              <li className="integration-step" key={step.title}>
                <span className="integration-step-number" aria-hidden="true">{String(index + 1).padStart(2, '0')}/</span>
                <h3>{step.title}</h3>
                <p>{step.description}</p>
                {step.image && <a className={`integration-step-image${step.wide ? ' is-wide' : ''}`} href={step.image} target="_blank" rel="noopener noreferrer" aria-label={`${openScreenshot}: ${step.title}`}>
                  <img src={step.image} {...responsiveImage(step.image, 'auto, (max-width: 768px) 100vw, 50vw')} alt={step.title} loading="lazy" decoding="async" />
                  <span className="integration-step-open" aria-hidden="true">{openScreenshot} ↗</span>
                </a>}
              </li>
            ))}
          </ol>
        </section>}

        {page.links.length > 0 && <section className="integration-partner-links" aria-labelledby="integration-partner-heading">
          <h2 id="integration-partner-heading">{copy.linksTitle}</h2>
          <div className="integration-partner-grid">
            {page.links.map((link) => (
              <a href={link.href} target="_blank" rel="sponsored noopener noreferrer" key={link.href}>
                <span>{link.label}</span>
                <ChevronRight />
              </a>
            ))}
          </div>
        </section>}
      </div>

      <div className="integration-bottom-transition" aria-hidden="true" />
      <section className="integration-related" aria-labelledby="integration-related-heading">
        <h2 id="integration-related-heading">{copy.relatedTitle}</h2>
        <div className="integration-related-grid">
          {related.filter((item) => item.slug !== integration.slug).map((item) => {
            const relatedCard = cards.find((entry) => entry.link_href === `/integrations/${item.slug}`);
            const title = relatedCard?.title ?? copy.pages[item.slug]?.title ?? item.slug;
            return (
              <Link className="integration-related-card" to={`/integrations/${item.slug}`} key={item.slug}>
                <div className="integration-related-logo"><img src={item.imageSrc} alt="" width="180" height="60" loading="lazy" /></div>
                <span className="integration-related-name">{title}<ChevronRight /></span>
              </Link>
            );
          })}
        </div>
        <div className="integration-bottom-actions">
          <Link className="integration-back-link" to="/#integrations-catalog">{copy.back}</Link>
          <Link className="integration-primary-link" to="/contact">{copy.connect}<ChevronCircle /></Link>
        </div>
      </section>
    </div>
  );
}
