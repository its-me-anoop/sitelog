import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const createUserWithEmailAndPasswordMock = vi.fn();
const sendEmailVerificationMock = vi.fn();

vi.mock('firebase/auth', () => ({
  createUserWithEmailAndPassword: (...args: unknown[]) =>
    createUserWithEmailAndPasswordMock(...args),
  sendEmailVerification: (...args: unknown[]) => sendEmailVerificationMock(...args),
}));
vi.mock('@/lib/firebase-client', () => ({ getFirebaseAuth: () => ({}) }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

import { mapSignupError, SignupForm } from '@/app/(auth)/signup/signup-form';

describe('mapSignupError', () => {
  it('classifies an already-registered email so the UI can offer a sign-in link', () => {
    expect(mapSignupError({ code: 'auth/email-already-in-use' })).toEqual({
      kind: 'email-in-use',
    });
  });

  it('gives a clear, actionable message for a weak password', () => {
    expect(mapSignupError({ code: 'auth/weak-password' })).toEqual({
      kind: 'message',
      text: 'Choose a password with at least 8 characters.',
    });
  });

  it('gives a clear message for an invalid email address', () => {
    expect(mapSignupError({ code: 'auth/invalid-email' })).toEqual({
      kind: 'message',
      text: 'Enter a valid email address.',
    });
  });

  it('falls back to a generic, calm message for unrecognised codes', () => {
    expect(mapSignupError({ code: 'auth/network-request-failed' })).toEqual({
      kind: 'message',
      text: 'Something went wrong creating your account. Please try again.',
    });
  });

  it('falls back to a generic message when the thrown value has no code at all', () => {
    expect(mapSignupError(new Error('boom'))).toEqual({
      kind: 'message',
      text: 'Something went wrong creating your account. Please try again.',
    });
  });
});

describe('SignupForm', () => {
  it('shows a calm message with a link to sign in when the email is already registered', async () => {
    createUserWithEmailAndPasswordMock.mockRejectedValueOnce({
      code: 'auth/email-already-in-use',
    });
    const user = userEvent.setup();
    render(<SignupForm />);

    await user.type(screen.getByLabelText(/work email/i), 'tom@example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'password123');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(await screen.findByText(/that email already has an account/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /sign in instead/i })).toHaveAttribute(
      'href',
      '/login',
    );
  });

  it('shows the weak-password message inline, with no login link', async () => {
    createUserWithEmailAndPasswordMock.mockRejectedValueOnce({ code: 'auth/weak-password' });
    const user = userEvent.setup();
    render(<SignupForm />);

    await user.type(screen.getByLabelText(/work email/i), 'tom@example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'short');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(
      await screen.findByText('Choose a password with at least 8 characters.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /sign in instead/i })).not.toBeInTheDocument();
  });
});
