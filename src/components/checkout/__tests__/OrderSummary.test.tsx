import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import OrderSummary from '../OrderSummary';

// QA 2 Dec 2026 (W-01, W-03, W-04): checks for the customer-facing checkout summary.
const costs = { productSubtotal: 1500, serviceFees: 0, shipping: 0, discount: 0, total: 1500, currency: 'NPR' } as const;
const base = {
  costs: { ...costs },
  discountCode: '',
  onDiscountCodeChange: () => {},
  onPaymentSelect: () => {},
  onPlaceOrder: jest.fn(),
};

describe('OrderSummary', () => {
  it('W-04: outside the Valley the delivery line is not "Free"', () => {
    render(<OrderSummary {...base} selectedPayment="cod" outsideValley />);
    expect(screen.getByTestId('delivery-charge')).toHaveTextContent("We'll call you with the charge");
  });

  it('W-04: inside the Valley delivery stays Free', () => {
    render(<OrderSummary {...base} selectedPayment="cod" />);
    expect(screen.getByTestId('delivery-charge')).toHaveTextContent('Free');
  });

  it('W-01: the blocked reason is visible text, and tapping the button reports the attempt instead of ordering', () => {
    const onBlockedAttempt = jest.fn();
    const onPlaceOrder = jest.fn();
    render(
      <OrderSummary
        {...base}
        onPlaceOrder={onPlaceOrder}
        selectedPayment="cod"
        placeOrderEnabled={false}
        blockedReason="Add your nearest landmark to continue."
        onBlockedAttempt={onBlockedAttempt}
      />
    );
    expect(screen.getByTestId('place-order-blocked-reason')).toHaveTextContent('Add your nearest landmark to continue.');
    const btn = screen.getByTestId('place-order');
    expect(btn).not.toHaveAttribute('title');
    expect(btn).toHaveAttribute('aria-describedby', 'place-order-blocked-reason');
    fireEvent.click(btn);
    expect(onBlockedAttempt).toHaveBeenCalledTimes(1);
    expect(onPlaceOrder).not.toHaveBeenCalled();
  });

  it('W-03: while placing, the button is disabled and says so', () => {
    const onPlaceOrder = jest.fn();
    render(<OrderSummary {...base} onPlaceOrder={onPlaceOrder} selectedPayment="cod" isProcessing />);
    const btn = screen.getByTestId('place-order');
    expect(btn).toBeDisabled();
    expect(btn).toHaveTextContent('Placing your order…');
    fireEvent.click(btn);
    expect(onPlaceOrder).not.toHaveBeenCalled();
  });
});
