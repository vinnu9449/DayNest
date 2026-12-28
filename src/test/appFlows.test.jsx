import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../contexts/AuthContext';
import { DataProvider } from '../contexts/DataContext';
import { ToastProvider } from '../contexts/ToastContext';
import { AppRoutes } from '../App';

function renderAt(path = '/') {
  return render(
    <ToastProvider>
      <AuthProvider>
        <DataProvider>
          <MemoryRouter initialEntries={[path]}>
            <AppRoutes />
          </MemoryRouter>
        </DataProvider>
      </AuthProvider>
    </ToastProvider>
  );
}

describe('Route Protection & End-to-End Auth UI', () => {
  it('redirects unauthenticated users to the login page', async () => {
    renderAt('/planner');
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /welcome back/i })).toBeInTheDocument();
    });
  });

  it('registers a new account and displays personalized dashboard', async () => {
    const user = userEvent.setup();
    renderAt('/register');

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /create your nest/i })).toBeInTheDocument();
    });

    await user.type(screen.getByLabelText(/display name/i), 'Samira');
    await user.type(screen.getByLabelText(/email address/i), 'samira@daynest.test');
    await user.type(screen.getByLabelText(/^password$/i), 'secret123');
    await user.type(screen.getByLabelText(/confirm password/i), 'secret123');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /samira/i })).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: /resolutions for/i })).toBeInTheDocument();
    });
  });
});
