import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AuthProvider } from '../../lib/auth-context';
import { ToastProvider } from '../../lib/toast-context';
import { LoginPage } from './LoginPage';

describe('LoginPage', () => {
  it('validates invalid email and missing password via Zod before submitting', async () => {
    render(
      <ToastProvider>
        <AuthProvider>
          <MemoryRouter>
            <LoginPage />
          </MemoryRouter>
        </AuthProvider>
      </ToastProvider>,
    );

    fireEvent.change(screen.getByLabelText(/Work Email/i), { target: { value: 'bad-email' } });
    fireEvent.click(screen.getByRole('button', { name: /Sign In/i }));

    await waitFor(() => {
      expect(screen.getByText(/Valid email address is required/i)).toBeInTheDocument();
      expect(screen.getByText(/Password is required/i)).toBeInTheDocument();
    });
  });
});
