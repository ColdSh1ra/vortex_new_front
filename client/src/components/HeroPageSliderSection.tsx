import { responsiveImage } from '../utils/imageSize';
import StickyHeading from './default/StickyHeading';
import { useI18n } from '../context/ContentContext';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useInitialContent } from '../context/ContentContext';
import SliderControls from './default/SliderControls';

function HeroPageSliderSection() {
  const { t } = useI18n();
    const content = useInitialContent()?.homepage.hero_page_slider_section ?? null;


    const [currentSlide, setCurrentSlide] = useState(0)
    const carouselRef = useRef<HTMLDivElement>(null)
    const scrollAnimationFrame = useRef<number | null>(null)

    const scrollToSlide = useCallback((requestedSlide: number) => {
        if (!content) {
            return;
        }

        const slideCount = content.slide_image_paths.length;

        if (slideCount === 0) {
            return;
        }

        const nextSlide = (requestedSlide + slideCount) % slideCount;
        const slideElement = carouselRef.current
            ?.querySelectorAll<HTMLElement>('.slide-content')[nextSlide];

        setCurrentSlide(nextSlide);
        carouselRef.current?.scrollTo({
            left: slideElement?.offsetLeft ?? 0,
            behavior: 'smooth',
        });
    }, [content]);

    useEffect(() => {
        if (!content || content.slide_image_paths.length < 2) {
            return;
        }

        const intervalId = window.setInterval(() => {
            scrollToSlide(currentSlide + 1);
        }, 5000);

        return () => window.clearInterval(intervalId);
    }, [content, currentSlide, scrollToSlide]);

    useEffect(() => () => {
        if (scrollAnimationFrame.current !== null) {
            window.cancelAnimationFrame(scrollAnimationFrame.current);
        }
    }, []);

    const updateCurrentSlideFromScroll = () => {
        if (scrollAnimationFrame.current !== null || !carouselRef.current) {
            return;
        }

        scrollAnimationFrame.current = window.requestAnimationFrame(() => {
            const carousel = carouselRef.current;

            if (!carousel) {
                scrollAnimationFrame.current = null;
                return;
            }

            const carouselCenter = carousel.scrollLeft + carousel.clientWidth / 2;
            const slides = Array.from(
                carousel.querySelectorAll<HTMLElement>('.slide-content')
            );

            if (slides.length === 0) {
                scrollAnimationFrame.current = null;
                return;
            }

            const closestSlide = slides.reduce((closestIndex, slide, index) => {
                const slideCenter = slide.offsetLeft + slide.offsetWidth / 2;
                const closestElement = slides[closestIndex];
                const closestCenter = closestElement.offsetLeft + closestElement.offsetWidth / 2;

                return Math.abs(slideCenter - carouselCenter) < Math.abs(closestCenter - carouselCenter)
                    ? index
                    : closestIndex;
            }, 0);

            setCurrentSlide(closestSlide);
            scrollAnimationFrame.current = null;
        });
    };

    const goToPreviousSlide = () => {
        scrollToSlide(currentSlide - 1);
    };

    const goToNextSlide = () => {
        scrollToSlide(currentSlide + 1);
    };

    return (
        <section className={'section-container hero-page-slider-section'}>
            {content && (
                <div className={'slider-wrapper'}>
                    <StickyHeading className={'section-title'}>
                        {content.section_title}
                    </StickyHeading>

                    <SliderControls onPrevious={goToPreviousSlide} onNext={goToNextSlide} controls="hero-slider" />

                    <div
                        className={'carousel-container'}
                        id="hero-slider"
                        ref={carouselRef}
                        onScroll={updateCurrentSlideFromScroll}
                    >
                        <div className={'slider-track'}>
                            {content.slide_image_paths.map((slidePath, index) => (
                                <div
                                    className={'slide-content display-flex align-content-center'}
                                    key={'slide_' + index + slidePath}
                                >
                                    <img
                                        className={'image slider-image'}
                                        src={slidePath}
                                        {...responsiveImage(slidePath, '(max-width: 768px) 350px, 66vw')}
                                        // The section is below the first screen. Later slides sit outside the clipped
                                        // track, where lazy loading would wait until they slide in: low priority instead.
                                        {...(index === 0 ? { loading: 'lazy' as const } : { fetchPriority: 'low' as const })}
                                        decoding="async"
                                        alt={t('common.slide', { number: index + 1 })}
                                        draggable={false} />
                                </div>
                            ))}
                        </div>

                    </div>
                </div>
            )}
        </section>
    );
}

export default HeroPageSliderSection
