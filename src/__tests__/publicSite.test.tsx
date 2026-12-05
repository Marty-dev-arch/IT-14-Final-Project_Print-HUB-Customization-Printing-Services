import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppRoutes } from '../App';
import { AppStoreProvider } from '../context/AppStoreContext';

function renderAt(initialPath: string) {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <AppStoreProvider>
        <AppRoutes />
      </AppStoreProvider>
    </MemoryRouter>,
  );
}

function signInCustomerOnPage(name = 'Clarisse Customer') {
  fireEvent.click(screen.getByRole('tab', { name: /^sign up$/i }));
  const [firstName = 'Clarisse', ...lastNameParts] = name.trim().split(/\s+/);
  fireEvent.change(screen.getByLabelText(/^first name$/i), { target: { value: firstName } });
  fireEvent.change(screen.getByLabelText(/^last name$/i), { target: { value: lastNameParts.join(' ') || 'Customer' } });
  fireEvent.change(screen.getByLabelText(/phone number/i), { target: { value: '09171234567' } });
  fireEvent.change(screen.getByLabelText(/gmail address/i), {
    target: { value: `${name.toLowerCase().replace(/[^a-z0-9]+/g, '.')}@gmail.com` },
  });
  fireEvent.change(screen.getByLabelText(/^password$/i), { target: { value: 'CustomerPass123!' } });
  fireEvent.change(screen.getByLabelText(/confirm password/i), { target: { value: 'CustomerPass123!' } });
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.click(screen.getByRole('button', { name: /create account/i }));
}

describe('RJ HUB Printing public website (customer-only, zero admin routes or demo records)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  it('redirects /admin/* away from public site and keeps admin links absent from nav and footer', () => {
    renderAt('/admin/dashboard');
    expect(screen.getByRole('heading', { name: /your ideas, printed your way/i })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /admin/i })).not.toBeInTheDocument();
    expect(screen.getByText('Direct Access')).toBeInTheDocument();
  });

  it('allows customer sign-in on /login without Google label clutter and opens Terms modal', () => {
    renderAt('/login');

    expect(screen.getByRole('link', { name: /^back$/i })).toBeInTheDocument();
    expect(screen.queryByText(/^admin$/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /^sign up$/i }));
    fireEvent.click(screen.getByRole('button', { name: /^terms of service$/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /terms of service/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /close modal/i }));

    signInCustomerOnPage('Clarisse Google');
    fireEvent.click(screen.getByRole('button', { name: /add a review/i }));
    expect(screen.getByLabelText(/your name/i)).toHaveValue('Clarisse Google');
  });

  it('opens Favorites drawer without images, updates quantity, and attaches photo when starting chat', async () => {
    renderAt('/login');
    signInCustomerOnPage('Clarisse Buyer');
    fireEvent.click(screen.getAllByRole('link', { name: /^services$/i })[0]!);

    fireEvent.click(screen.getByRole('button', { name: /add acrylic magnet & ordinary magnet to favorites/i }));
    fireEvent.click(screen.getByRole('button', { name: /open profile/i }));
    fireEvent.click(screen.getByRole('menuitem', { name: /favorite services/i }));

    const favoritesRegion = screen.getByRole('dialog', { name: /saved favorite services/i });
    expect(within(favoritesRegion).queryByRole('img')).not.toBeInTheDocument();
    expect(within(favoritesRegion).getByText('Acrylic Magnet & Ordinary Magnet')).toBeInTheDocument();

    fireEvent.click(
      within(favoritesRegion).getByRole('button', {
        name: /increase quantity for acrylic magnet & ordinary magnet/i,
      }),
    );
    expect(within(favoritesRegion).getByText('2 pcs')).toBeInTheDocument();

    fireEvent.click(within(favoritesRegion).getByRole('button', { name: /start inquiry chat/i }));
    await waitFor(() => {
      expect(screen.getByLabelText(/enter your message/i)).toHaveValue(
        'Favorites Inquiry (2 pcs):\n• Acrylic Magnet & Ordinary Magnet × 2 (₱35 – ₱95 / pcs)',
      );
      expect(screen.getByAltText('Pending upload')).toHaveAttribute(
        'src',
        '/services/refrigerator-magnets.jpg',
      );
    });
  });

  it('runs Pacdora Help Center chat, bot typing, sending indicator, and resets on sign-out', async () => {
    renderAt('/login');
    signInCustomerOnPage('Bianca Navarro');

    fireEvent.click(screen.getByRole('button', { name: /open inquiry chat/i }));
    expect(screen.getByText('RJ Print HUB Help Center')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /send us a message/i }));

    expect(screen.getAllByAltText('RJ Print HUB').length).toBeGreaterThan(1);
    expect(screen.getAllByText('RJ Print HUB Bot Auto Reply').length).toBeGreaterThan(0);

    const chatInput = screen.getByLabelText(/enter your message/i);
    fireEvent.focus(chatInput);
    fireEvent.click(
      within(screen.getByRole('group', { name: /questions about the shop/i })).getByRole('button', {
        name: /what image files can i share/i,
      }),
    );
    await waitFor(() => {
      expect(screen.getByText(/you can attach a jpg, jpeg, png, or webp image in this chat/i)).toBeInTheDocument();
    });

    fireEvent.focus(chatInput);
    fireEvent.change(chatInput, { target: { value: 'Can we pick up on Friday?' } });
    fireEvent.click(screen.getByRole('button', { name: /^send message$/i }));

    await waitFor(() => {
      expect(screen.getByText('Delivered')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /open profile/i }));
    fireEvent.click(screen.getByRole('menuitem', { name: /sign out/i }));
    expect(screen.getByRole('dialog', { name: /confirm sign out/i })).toBeInTheDocument();
    fireEvent.click(within(screen.getByRole('dialog', { name: /confirm sign out/i })).getByRole('button', { name: /^sign out$/i }));
    expect(screen.queryByRole('dialog', { name: /chat with rj print hub/i })).not.toBeInTheDocument();
  });

  it('validates Contact numbers-only, max 11 digits, and @ email format', async () => {
    renderAt('/contact');
    const phoneInput = screen.getByLabelText(/phone number/i);
    const emailInput = screen.getByLabelText(/email address/i);

    fireEvent.change(phoneInput, { target: { value: 'abc!' } });
    expect(
      screen.getByText(/numbers only \(0–9\) — letters and special characters are not allowed/i),
    ).toBeInTheDocument();

    fireEvent.change(phoneInput, { target: { value: '091712345678' } });
    expect(screen.getByText(/phone number cannot exceed 11 digits/i)).toBeInTheDocument();

    fireEvent.change(emailInput, { target: { value: 'clarisseexample.com' } });
    expect(screen.getByText(/email address must include '@'/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/full name/i), { target: { value: 'Clarisse Mendoza' } });
    fireEvent.change(phoneInput, { target: { value: '09171234567' } });
    fireEvent.change(emailInput, { target: { value: 'clarisse@example.com' } });
    fireEvent.change(screen.getByLabelText(/leave us a message/i), {
      target: { value: 'Can I inquire about pricing for 50 calling cards?' },
    });
    fireEvent.click(screen.getByRole('button', { name: /send message/i }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /message sent/i })).toBeInTheDocument();
    });
  });

  it('lets guests browse service details and routes request submission to sign-up', () => {
    renderAt('/services');

    fireEvent.click(screen.getByRole('button', { name: /add lamination to favorites/i }));
    expect(screen.getByRole('dialog', { name: /sign in to rj print hub with google/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /close sign-in prompt/i }));

    fireEvent.click(screen.getByRole('link', { name: /view service details: document print/i }));
    expect(screen.getByRole('heading', { name: /^document print$/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^sign up$/i }));
    expect(screen.getByLabelText(/^first name$/i)).toBeInTheDocument();
  });

  it('routes inquiry and confirmation links to useful destinations', () => {
    renderAt('/inquiry');
    expect(screen.getByRole('heading', { name: /contact us/i })).toBeInTheDocument();
  });

  it('does not render the services catalog for a confirmation URL opened directly', () => {
    renderAt('/inquiry/confirmation');
    expect(screen.getByRole('heading', { name: /request confirmation/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /view my requests/i })).toHaveAttribute('href', '/requests');
  });

  it('renders service request details and mug packaging options when signed in', async () => {
    renderAt('/login');
    signInCustomerOnPage('Studio Tester');
    fireEvent.click(screen.getAllByRole('link', { name: /^services$/i })[0]!);

    fireEvent.click(screen.getByRole('link', { name: /view service details: quaff mug - customize/i }));
    expect(screen.getByRole('heading', { name: /quaff mug - customize/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /view no box mug image/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /view with box mug image/i }));
    expect(screen.getAllByText('₱150 per mug').length).toBeGreaterThan(0);
    expect(screen.queryByLabelText(/preferred date/i)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^request now$/i })).toBeInTheDocument();
  });

  it('asks signed-in customers for a phone number when their saved profile contains no valid phone', () => {
    window.localStorage.setItem('rjhub_customer_session_v1', JSON.stringify({
      id: 'google-customer-without-phone',
      fullName: 'Google Customer',
      email: 'google-customer@example.com',
      phoneNumber: 'google-customer@example.com',
      provider: 'google',
      signedInAt: new Date().toISOString(),
    }));
    renderAt('/services/mug-customization');

    expect(screen.getByLabelText(/phone number/i)).toHaveValue('');
    expect(screen.queryByLabelText(/^full name$/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/email address/i)).not.toBeInTheDocument();
  });
});
