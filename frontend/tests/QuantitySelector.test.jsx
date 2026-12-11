import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import QuantitySelector from '../src/components/QuantitySelector.jsx';

describe('QuantitySelector', () => {
  it('defaults to 1, disables minus at 1, increments/decrements by 1, and disables plus at max', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    const { rerender } = render(
      <QuantitySelector value={1} max={3} onChange={onChange} />
    );

    const minusBtn = screen.getByRole('button', { name: /decrease ticket quantity/i });
    const plusBtn = screen.getByRole('button', { name: /increase ticket quantity/i });

    expect(screen.getByText(/select number of tickets/i)).toBeInTheDocument();
    expect(screen.getByTestId('ticket-quantity-value')).toHaveTextContent('1');
    expect(minusBtn).toBeDisabled();
    expect(plusBtn).not.toBeDisabled();

    await user.click(plusBtn);
    expect(onChange).toHaveBeenCalledWith(2);

    rerender(<QuantitySelector value={3} max={3} onChange={onChange} />);
    expect(screen.getByTestId('ticket-quantity-value')).toHaveTextContent('3');
    expect(minusBtn).not.toBeDisabled();
    expect(plusBtn).toBeDisabled();

    await user.click(minusBtn);
    expect(onChange).toHaveBeenCalledWith(2);
  });
});
