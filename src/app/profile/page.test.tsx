import React from 'react';
import { render, screen } from '@testing-library/react';
import { redirect } from 'next/navigation';
import ProfilePage from './page';
import * as apiClient from '@/lib/apiClient';

// next's redirect() throws to stop rendering; the mock must too, or the page would carry on as a guest.
jest.mock('next/navigation', () => ({
  redirect: jest.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
}));

jest.mock('@/lib/apiClient', () => ({
  getUserProfile: jest.fn(),
}));

const mockGetUser = jest.fn();
const mockRpc = jest.fn();
jest.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({ auth: { getUser: mockGetUser }, rpc: mockRpc }),
}));

jest.mock('@/components/profile/ProfileView', () => {
  return function MockProfileView({ profile, email }: { profile: any; email?: string | null }) {
    return (
      <div data-testid="profile-view">
        <span data-testid="profile-display-name">{profile.display_name}</span>
        <span data-testid="profile-username">{profile.username}</span>
        <span data-testid="profile-email">{email}</span>
      </div>
    );
  };
});

// ProfileExtras is an async server component (orders, addresses, loyalty) — covered by its own helpers' tests.
jest.mock('@/components/profile/ProfileExtras', () => {
  return function MockExtras({ userId }: { userId: string }) {
    return <div data-testid="profile-extras">{userId}</div>;
  };
});

const mockProfile = {
  id: 'user-123',
  username: 'testuser',
  display_name: 'Test User',
  avatar_url: null,
  bio: 'This is a test bio',
  is_verified: true,
  role_version: 1,
  created_at: '2023-01-01T00:00:00Z',
  updated_at: '2023-01-02T00:00:00Z',
};

const authUser = {
  id: 'user-123',
  email: 'shishirbhusal08@example.com',
  created_at: '2026-01-01T00:00:00Z',
  user_metadata: {},
};

describe('ProfilePage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetUser.mockResolvedValue({ data: { user: authUser } });
    mockRpc.mockResolvedValue({ data: null, error: { code: 'PGRST202', message: 'function not found' } });
  });

  test('renders "My account" with the profile and the extras for a signed-in customer', async () => {
    (apiClient.getUserProfile as jest.Mock).mockResolvedValue(mockProfile);

    render(await ProfilePage());

    // S-06: the heading no longer promises "Manage your account information and preferences".
    expect(screen.getByText('My account')).toBeInTheDocument();
    expect(screen.queryByText(/Manage your account information/)).not.toBeInTheDocument();
    expect(screen.getByTestId('profile-display-name')).toHaveTextContent('Test User');
    expect(screen.getByTestId('profile-email')).toHaveTextContent('shishirbhusal08@example.com');
    expect(screen.getByTestId('profile-extras')).toHaveTextContent('user-123');
    expect(redirect).not.toHaveBeenCalled();
  });

  test('sends a signed-OUT visitor to log in and brings them back', async () => {
    mockGetUser.mockResolvedValue({ data: { user: null } });
    (apiClient.getUserProfile as jest.Mock).mockResolvedValue(null);

    await expect(ProfilePage()).rejects.toThrow('NEXT_REDIRECT:/auth/login?redirect=/profile');
    expect(redirect).toHaveBeenCalledWith('/auth/login?redirect=/profile');
  });

  test('S-01: a signed-in customer with NO user_profiles row is NOT bounced; the row is created lazily', async () => {
    (apiClient.getUserProfile as jest.Mock).mockResolvedValue(null);
    mockRpc.mockResolvedValue({ data: { ...mockProfile, display_name: 'Created Lazily' }, error: null });

    render(await ProfilePage());

    expect(mockRpc).toHaveBeenCalledWith('ensure_my_profile_v1');
    expect(screen.getByTestId('profile-display-name')).toHaveTextContent('Created Lazily');
    expect(redirect).not.toHaveBeenCalled();
  });

  test('S-01: ...and if the database function is not deployed yet, the page is built from the account itself', async () => {
    (apiClient.getUserProfile as jest.Mock).mockResolvedValue(null);
    // mockRpc default = function not found

    render(await ProfilePage());

    expect(redirect).not.toHaveBeenCalled();
    expect(screen.getByTestId('profile-display-name')).toHaveTextContent('shishirbhusal08');
    expect(screen.getByTestId('profile-extras')).toBeInTheDocument();
  });
});
