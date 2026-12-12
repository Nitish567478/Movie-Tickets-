import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import HomeHeroSlider from '../src/components/HomeHeroSlider.jsx';

function renderSlider(props = {}) {
  return render(
    <HomeHeroSlider
      upcomingCount={4}
      categoriesCount={4}
      onExplore={vi.fn()}
      onSelectCategory={vi.fn()}
      {...props}
    />
  );
}

describe('HomeHeroSlider', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('renders the Experience Atlas hero and changes slides with controls and indicators', () => {
    renderSlider();

    expect(
      screen.getByRole('heading', {
        name: /the world is better when experienced live/i,
      })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /feel the energy/i })
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: /next featured experience/i })
    );
    expect(
      screen.getByRole('heading', { name: /see something extraordinary/i })
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: /show slide 3: experiences/i })
    );
    expect(
      screen.getByRole('heading', { name: /make the moment yours/i })
    ).toBeInTheDocument();
  });

  it('autoplays every 5.5 seconds, pauses while hovered, and resumes afterward', () => {
    vi.useFakeTimers();
    renderSlider();

    const slider = screen.getByRole('region', {
      name: /featured stagepass experiences/i,
    });

    act(() => {
      vi.advanceTimersByTime(5500);
    });
    expect(
      screen.getByRole('heading', { name: /see something extraordinary/i })
    ).toBeInTheDocument();

    fireEvent.mouseEnter(slider);
    act(() => {
      vi.advanceTimersByTime(11000);
    });
    expect(
      screen.getByRole('heading', { name: /see something extraordinary/i })
    ).toBeInTheDocument();

    fireEvent.mouseLeave(slider);
    act(() => {
      vi.advanceTimersByTime(5500);
    });
    expect(
      screen.getByRole('heading', { name: /make the moment yours/i })
    ).toBeInTheDocument();
  });

  it('routes slide actions to the corresponding existing category filter', () => {
    const onSelectCategory = vi.fn();
    renderSlider({ onSelectCategory });

    fireEvent.click(
      screen.getByRole('button', { name: /explore concerts/i })
    );

    expect(onSelectCategory).toHaveBeenCalledWith('concert');
  });

  it('supports arrow-key navigation and manually pausing slide rotation', () => {
    vi.useFakeTimers();
    renderSlider();

    const slider = screen.getByRole('region', {
      name: /featured stagepass experiences/i,
    });
    fireEvent.keyDown(slider, { key: 'ArrowRight' });

    expect(
      screen.getByRole('heading', { name: /see something extraordinary/i })
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: /pause slide rotation/i })
    );
    expect(
      screen.getByRole('button', { name: /resume slide rotation/i })
    ).toHaveAttribute('aria-pressed', 'false');

    act(() => {
      vi.advanceTimersByTime(5500);
    });
    expect(
      screen.getByRole('heading', { name: /see something extraordinary/i })
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: /resume slide rotation/i })
    );
    act(() => {
      vi.advanceTimersByTime(5500);
    });
    expect(
      screen.getByRole('heading', { name: /make the moment yours/i })
    ).toBeInTheDocument();
  });
});
