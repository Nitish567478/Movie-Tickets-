import { useEffect, useState } from 'react';

const SLIDES = [
  {
    key: 'music',
    category: 'Live music',
    filterCategory: 'concert',
    image: '/posters/hero-stage.jpg',
    alt: 'Audience gathered beneath the lights of a live performance',
    title: 'Feel the energy.',
    description:
      'Discover live music, extraordinary performances and unforgettable nights.',
    action: 'Explore Concerts',
  },
  {
    key: 'cinema',
    category: 'Cinema',
    filterCategory: 'movie',
    image: '/posters/kalki-demo.jpg',
    alt: 'Cinematic artwork for an upcoming movie experience',
    title: 'See something extraordinary.',
    description:
      'Find your next cinematic experience and discover special screenings.',
    action: 'Explore Movies',
  },
  {
    key: 'experiences',
    category: 'Experiences',
    filterCategory: '',
    image: '/posters/forest-demo.jpg',
    alt: 'A scenic destination for an unforgettable live experience',
    title: 'Make the moment yours.',
    description:
      'Explore experiences that bring people together and create lasting memories.',
    action: 'Explore Events',
  },
];

const SLIDE_INTERVAL = 5500;

function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
  );
}

export default function HomeHeroSlider({
  upcomingCount = 0,
  categoriesCount = 0,
  onExplore,
  onSelectCategory,
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focusWithin, setFocusWithin] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(prefersReducedMotion);
  const [rotationRequested, setRotationRequested] = useState(true);
  const activeSlide = SLIDES[activeIndex];
  const rotationPaused =
    hovered || focusWithin || reducedMotion || !rotationRequested;

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return undefined;
    const preference = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    );
    const updatePreference = (event) => setReducedMotion(event.matches);

    setReducedMotion(preference.matches);
    preference.addEventListener?.('change', updatePreference);
    return () =>
      preference.removeEventListener?.('change', updatePreference);
  }, []);

  useEffect(() => {
    if (rotationPaused) return undefined;
    const timer = window.setInterval(() => {
      setActiveIndex((index) => (index + 1) % SLIDES.length);
    }, SLIDE_INTERVAL);
    return () => window.clearInterval(timer);
  }, [rotationPaused]);

  const moveSlide = (direction) => {
    setActiveIndex(
      (index) => (index + direction + SLIDES.length) % SLIDES.length
    );
  };

  const handleKeyDown = (event) => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      moveSlide(-1);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      moveSlide(1);
    }
  };

  const handleBlur = (event) => {
    if (!event.currentTarget.contains(event.relatedTarget)) {
      setFocusWithin(false);
    }
  };

  return (
    <section className="atlas-hero" aria-labelledby="atlas-hero-title">
      <div className="atlas-hero__copy">
        <p className="atlas-kicker">
          <span aria-hidden="true" className="atlas-kicker__line" />
          StagePass &nbsp;/&nbsp; The Experience Atlas
        </p>
        <h1 id="atlas-hero-title" className="atlas-hero__title">
          The world is better when experienced live.
        </h1>
        <p className="atlas-hero__description">
          Find the moments worth showing up for. Discover extraordinary events,
          performances and experiences with StagePass.
        </p>

        <div className="atlas-hero__actions">
          <button
            type="button"
            onClick={onExplore}
            className="atlas-button atlas-button--primary"
          >
            Explore Experiences
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M5 12h14m-6-6 6 6-6 6"
              />
            </svg>
          </button>
          <button
            type="button"
            onClick={onExplore}
            className="atlas-button atlas-button--text"
          >
            Discover what&apos;s happening
          </button>
        </div>

        <div className="atlas-hero__stats" data-testid="hero-stats">
          <div className="atlas-hero__stat">
            <span className="atlas-hero__stat-value">{upcomingCount}</span>
            <span className="atlas-hero__stat-label">Upcoming events</span>
          </div>
          <span aria-hidden="true" className="atlas-hero__stat-divider" />
          <div className="atlas-hero__stat">
            <span className="atlas-hero__stat-value">{categoriesCount}</span>
            <span className="atlas-hero__stat-label">Categories represented</span>
          </div>
        </div>
      </div>

      <div
        className="atlas-slider"
        role="region"
        aria-label="Featured StagePass experiences"
        aria-roledescription="carousel"
        tabIndex={0}
        onKeyDown={handleKeyDown}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onFocus={() => setFocusWithin(true)}
        onBlur={handleBlur}
      >
        <div className="atlas-slider__media">
          {SLIDES.map((slide, index) => (
            <img
              key={slide.key}
              src={slide.image}
              alt={index === activeIndex ? slide.alt : ''}
              aria-hidden={index !== activeIndex}
              loading={index === 0 ? 'eager' : 'lazy'}
              decoding="async"
              className={`atlas-slider__image ${
                index === activeIndex ? 'is-active' : ''
              }`}
            />
          ))}
          <div className="atlas-slider__shade" aria-hidden="true" />
          <div className="atlas-slider__index" aria-hidden="true">
            <span>Experience</span>
            <span className="atlas-slider__index-rule" />
            <span>
              {String(activeIndex + 1).padStart(2, '0')} /{' '}
              {String(SLIDES.length).padStart(2, '0')}
            </span>
          </div>

          <div className="atlas-slider__caption" aria-live="polite">
            <p className="atlas-slider__category">{activeSlide.category}</p>
            <h2 key={activeSlide.key} className="atlas-slider__title">
              {activeSlide.title}
            </h2>
            <p className="atlas-slider__description">
              {activeSlide.description}
            </p>
            <button
              type="button"
              className="atlas-slider__action"
              onClick={() => onSelectCategory?.(activeSlide.filterCategory)}
            >
              {activeSlide.action}
              <svg
                aria-hidden="true"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M4 12 12 4M5 4h7v7"
                />
              </svg>
            </button>
          </div>

          <div className="atlas-slider__controls">
            <div
              className="atlas-slider__progress"
              role="group"
              aria-label="Choose a slide"
            >
              {SLIDES.map((slide, index) => (
                <button
                  key={slide.key}
                  type="button"
                  aria-label={`Show slide ${index + 1}: ${slide.category}`}
                  aria-current={index === activeIndex ? 'true' : undefined}
                  onClick={() => setActiveIndex(index)}
                  className={`atlas-slider__indicator ${
                    index === activeIndex ? 'is-active' : ''
                  }`}
                >
                  <span />
                </button>
              ))}
            </div>
            <div className="atlas-slider__arrows">
              <button
                type="button"
                aria-label="Previous featured experience"
                onClick={() => moveSlide(-1)}
                className="atlas-slider__arrow"
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M19 12H5m6 7-7-7 7-7"
                  />
                </svg>
              </button>
              <button
                type="button"
                aria-label="Next featured experience"
                onClick={() => moveSlide(1)}
                className="atlas-slider__arrow"
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M5 12h14m-6-7 7 7-7 7"
                  />
                </svg>
              </button>
            </div>
            <button
              type="button"
              aria-label={
                rotationRequested
                  ? 'Pause slide rotation'
                  : 'Resume slide rotation'
              }
              aria-pressed={rotationRequested}
              onClick={() => setRotationRequested((requested) => !requested)}
              className="atlas-slider__pause"
            >
              {rotationRequested ? 'Pause' : 'Play'}
            </button>
          </div>
        </div>
        <span className="atlas-slider__ticket-mark" aria-hidden="true">
          SP
        </span>
      </div>
    </section>
  );
}
