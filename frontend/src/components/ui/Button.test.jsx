import { render, screen } from '@testing-library/react';
import { Button } from './Button.jsx';

describe('Button', () => {
  it('uses the public primary visual variant', () => {
    render(<Button variant="publicPrimary">Book a demo</Button>);
    expect(screen.getByRole('button', { name: 'Book a demo' }).className).toContain(
      'publicPrimary',
    );
  });
});
