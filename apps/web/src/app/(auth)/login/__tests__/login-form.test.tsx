import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const signInWithEmailAndPasswordMock = vi.fn();
const sendSignInLinkToEmailMock = vi.fn();

vi.mock('firebase/auth', () => ({
  signInWithEmailAndPassword: (...args: unknown[]) => signInWithEmailAndPasswordMock(...args),
  sendSignInLinkToEmail: (...args: unknown[]) => sendSignInLinkToEmailMock(...args),
}));
vi.mock('@/lib/firebase-client', () => ({ getFirebaseAuth: () => ({}) }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

import { LoginForm, mapLoginError } from '@/app/(auth)/login/login-form';

describe('mapLoginError', () => {
  it('gives a calm, non-specific message for an invalid credential', () => {
    expect(mapLoginError({ code: 'auth/invalid-credential' })).toBe(
      'Email or password is incorrect.',
    );
  });

  it('treats the legacy wrong-password and user-not-found codes the same way', () => {
    expect(mapLoginError({ code: 'auth/wrong-password' })).toBe('Email or password is incorrect.');
    expect(mapLoginError({ code: 'auth/user-not-found' })).toBe('Email or password is incorrect.');
  });

  it('tells the user to wait when rate-limited', () => {
    expect(mapLoginError({ code: 'auth/too-many-requests' })).toBe(
      'Too many attempts — try again in a few minutes.',
    );
  });

  it('gives a clear message for an invalid email address', () => {
    expect(mapLoginError({ code: 'auth/invalid-email' })).toBe('Enter a valid email address.');
  });

  it('falls back to a generic, calm message for unrecognised codes', () => {
    expect(mapLoginError({ code: 'auth/network-request-failed' })).toBe(
      'Something went wrong signing you in. Please try again.',
    );
  });
});

describe('LoginForm', () => {
  it('shows "Email or password is incorrect" when the credential is rejected', async () => {
    signInWithEmailAndPasswordMock.mockRejectedValueOnce({ code: 'auth/invalid-credential' });
    const user = userEvent.setup();
    render(<LoginForm />);

    await user.type(screen.getByLabelText(/^email$/i), 'tom@example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'wrong-password');
    await user.click(screen.getByRole('button', { name: /^sign in$/i }));

    expect(await screen.findByText('Email or password is incorrect.')).toBeInTheDocument();
  });

  it('shows a wait message when rate-limited', async () => {
    signInWithEmailAndPasswordMock.mockRejectedValueOnce({ code: 'auth/too-many-requests' });
    const user = userEvent.setup();
    render(<LoginForm />);

    await user.type(screen.getByLabelText(/^email$/i), 'tom@example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'password123');
    await user.click(screen.getByRole('button', { name: /^sign in$/i }));

    expect(
      await screen.findByText('Too many attempts — try again in a few minutes.'),
    ).toBeInTheDocument();
  });
});
