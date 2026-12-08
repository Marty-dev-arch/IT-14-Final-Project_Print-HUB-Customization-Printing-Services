import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { KeyRound, MapPin, MoreVertical, Trash2, Upload, User } from 'lucide-react';
import { ProfileAvatar } from '../../components/ProfileAvatar';
import { ScrollReveal } from '../../components/ScrollReveal';
import { StudioModal } from '../../components/StudioModal';
import { CustomerAddressMapPicker } from '../../components/CustomerAddressMapPicker';
import { useAppStore } from '../../context/AppStoreContext';
import { useLanguage } from '../../context/LanguageContext';
import { apiUrl, fetchWithTimeout } from '../../lib/api';
import { isValidPhPhone, sanitizePhPhone } from '../../lib/validation';
import type { CustomerAddress } from '../../types/domain';

type SettingsTab = 'account' | 'addresses' | 'password';
type EditingField = 'name' | 'email' | 'phone' | null;

export function ProfileSettingsPage() {
  const { t } = useLanguage();
  const {
    customerSession,
    session,
    updateProfile,
    refreshCustomerProfile,
    saveCustomerAddress,
    removeCustomerAddress,
    signOutCustomer,
    signOut,
  } = useAppStore();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const requestedTab = searchParams.get('tab');
  const activeTab: SettingsTab = requestedTab === 'addresses' || requestedTab === 'password'
    ? requestedTab
    : 'account';
  const setActiveTab = (tab: SettingsTab) => {
    setSearchParams(tab === 'account' ? {} : { tab }, { replace: true });
  };
  const [editingField, setEditingField] = useState<EditingField>(null);
  const [fieldValue, setFieldValue] = useState('');
  const [addressPickerOpen, setAddressPickerOpen] = useState(false);
  const [openAddressMenuKey, setOpenAddressMenuKey] = useState<string | null>(null);
  const [addressPendingDelete, setAddressPendingDelete] = useState<{ index: number; label: string } | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [statusIsError, setStatusIsError] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [emailVerificationTarget, setEmailVerificationTarget] = useState<string | null>(null);
  const [emailVerificationCode, setEmailVerificationCode] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);

  useEffect(() => {
    if (!addressPickerOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [addressPickerOpen]);

  useEffect(() => {
    if (!openAddressMenuKey) return;
    const dismissAddressMenu = (event: PointerEvent) => {
      if (event.target instanceof Element && event.target.closest('[data-address-menu]')) return;
      setOpenAddressMenuKey(null);
    };
    const closeAddressMenuOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpenAddressMenuKey(null);
    };
    document.addEventListener('pointerdown', dismissAddressMenu);
    window.addEventListener('keydown', closeAddressMenuOnEscape);
    return () => {
      document.removeEventListener('pointerdown', dismissAddressMenu);
      window.removeEventListener('keydown', closeAddressMenuOnEscape);
    };
  }, [openAddressMenuKey]);

  const activeName =
    customerSession?.fullName ?? session?.admin.displayName ?? 'Guest Visitor';
  const activeEmail =
    customerSession?.email ?? session?.admin.email ?? 'Not signed in yet';
  const activeAvatar =
    customerSession?.avatarDataUrl ?? session?.admin.avatarDataUrl;
  const isSignedIn = Boolean(customerSession || session);

  function startEdit(field: Exclude<EditingField, null>, initialValue: string) {
    setEditingField(field);
    setFieldValue(initialValue);
    setEmailVerificationTarget(null);
    setEmailVerificationCode('');
    setStatusMessage(null);
    setStatusIsError(false);
  }

  async function handleSaveField(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (profileSaving) return;
    if (editingField === 'phone') {
      const phoneNumber = sanitizePhPhone(fieldValue);
      if (fieldValue.trim() && !isValidPhPhone(phoneNumber)) {
        setStatusMessage('Enter a valid 11-digit Philippine mobile number starting with 09 (e.g., 09171234567).');
        setStatusIsError(true);
        return;
      }
      setProfileSaving(true);
      try {
        await updateProfile({ phoneNumber });
        setStatusMessage(phoneNumber ? 'Phone number updated.' : 'Phone number removed.');
        setStatusIsError(false);
        setEditingField(null);
      } catch (error) {
        setStatusMessage(error instanceof Error ? error.message : 'Unable to save your phone number. Please try again.');
        setStatusIsError(true);
      } finally {
        setProfileSaving(false);
      }
      return;
    }

    const clean = fieldValue.trim();
    if (!clean) {
      setStatusMessage(editingField === 'email' ? 'Enter an email address.' : 'Enter your name.');
      setStatusIsError(true);
      return;
    }

    if (editingField === 'email') {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
        setStatusMessage('Enter a valid email address.');
        setStatusIsError(true);
        return;
      }
      if (session && !customerSession) {
        setProfileSaving(true);
        try {
          await updateProfile({ email: clean });
          setStatusMessage('Email updated.');
          setStatusIsError(false);
          setEditingField(null);
        } catch (error) {
          setStatusMessage(error instanceof Error ? error.message : 'Unable to save your email address. Please try again.');
          setStatusIsError(true);
        } finally {
          setProfileSaving(false);
        }
        return;
      }
      if (clean.toLowerCase() === activeEmail.toLowerCase()) {
        setStatusMessage('That is already the email on your account.');
        setStatusIsError(true);
        return;
      }
      setProfileSaving(true);
      try {
        const response = await fetchWithTimeout(apiUrl('/api/auth/profile/email/change'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          cache: 'no-store',
          body: JSON.stringify({ email: clean }),
        });
        const payload = await response.json().catch(() => null) as { error?: unknown; message?: unknown } | null;
        if (!response.ok) throw new Error(typeof payload?.error === 'string' ? payload.error : 'Unable to send the email verification code. Please try again.');
        setEmailVerificationTarget(clean.toLowerCase());
        setEmailVerificationCode('');
        setStatusMessage(typeof payload?.message === 'string' ? payload.message : 'Verification code sent. Check your new email address.');
        setStatusIsError(false);
      } catch (error) {
        setStatusMessage(error instanceof Error ? error.message : 'Unable to send the email verification code. Please try again.');
        setStatusIsError(true);
      } finally {
        setProfileSaving(false);
      }
      return;
    }

    if (editingField === 'name') {
      if (clean.length < 2 || clean.length > 80) {
        setStatusMessage('Enter a name between 2 and 80 characters.');
        setStatusIsError(true);
        return;
      }
      setProfileSaving(true);
      try {
        await updateProfile({ fullName: clean });
        setStatusMessage('Name updated.');
        setStatusIsError(false);
        setEditingField(null);
      } catch (error) {
        setStatusMessage(error instanceof Error ? error.message : 'Unable to save your name. Please try again.');
        setStatusIsError(true);
      } finally {
        setProfileSaving(false);
      }
    }
  }

  async function handleVerifyEmailChange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!emailVerificationTarget || profileSaving) return;
    if (!/^\d{6}$/.test(emailVerificationCode)) {
      setStatusMessage('Enter the six-digit code sent to your new email address.');
      setStatusIsError(true);
      return;
    }
    setProfileSaving(true);
    try {
      const response = await fetchWithTimeout(apiUrl('/api/auth/profile/email/verify'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        cache: 'no-store',
        body: JSON.stringify({ email: emailVerificationTarget, code: emailVerificationCode }),
      });
      const payload = await response.json().catch(() => null) as { error?: unknown } | null;
      if (!response.ok) throw new Error(typeof payload?.error === 'string' ? payload.error : 'Unable to verify your new email address. Please try again.');
      await refreshCustomerProfile();
      setEditingField(null);
      setEmailVerificationTarget(null);
      setEmailVerificationCode('');
      setStatusMessage('Email address updated and verified.');
      setStatusIsError(false);
    } catch (error) {
      setStatusMessage(error instanceof Error ? error.message : 'Unable to verify your new email address. Please try again.');
      setStatusIsError(true);
    } finally {
      setProfileSaving(false);
    }
  }

  async function handleSaveAddress(address: CustomerAddress) {
    if (!customerSession) return;
    const addresses = customerSession.addresses ?? [];
    if (addresses.length >= 5) {
      setStatusMessage('You can save up to five addresses.');
      setStatusIsError(true);
      return;
    }
    try {
      await saveCustomerAddress(address);
      setAddressPickerOpen(false);
      setStatusMessage('Address saved.');
      setStatusIsError(false);
    } catch (error) {
      setStatusMessage(error instanceof Error ? error.message : 'Unable to save this address. Please try again.');
      setStatusIsError(true);
      throw error;
    }
  }

  async function handleChangePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPasswordError(null);
    setStatusMessage(null);
    if (newPassword !== confirmNewPassword) {
      setPasswordError(t('New passwords do not match.'));
      return;
    }
    if (currentPassword === newPassword) {
      setPasswordError(t('Choose a new password that is different from your current password.'));
      return;
    }

    setPasswordSaving(true);
    try {
      const response = await fetchWithTimeout(apiUrl('/api/auth/password/change'), {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const payload = await response.json().catch(() => null) as { error?: unknown; message?: unknown } | null;
      if (!response.ok) {
        throw new Error(typeof payload?.error === 'string' ? payload.error : t('Unable to change your password. Please try again.'));
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setStatusMessage(typeof payload?.message === 'string' ? payload.message : t('Password changed successfully.'));
    } catch (error) {
      setPasswordError(error instanceof Error ? error.message : t('Unable to change your password. Please try again.'));
    } finally {
      setPasswordSaving(false);
    }
  }

  async function confirmRemoveAddress(indexToRemove: number) {
    if (!customerSession) return;
    const address = (customerSession.addresses ?? [])[indexToRemove];
    if (!address || typeof address === 'string') {
      setStatusMessage('This saved address is unavailable. Refresh the page and try again.');
      setStatusIsError(true);
      setAddressPendingDelete(null);
      return;
    }
    try {
      await removeCustomerAddress(address.id);
      setStatusMessage('Address removed.');
      setStatusIsError(false);
      setAddressPendingDelete(null);
    } catch (error) {
      setStatusMessage(error instanceof Error ? error.message : 'Unable to remove this address. Please try again.');
      setStatusIsError(true);
    }
  }

  async function handleAvatarUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    const supportedTypes = ['image/png', 'image/jpeg', 'image/webp'];
    if (!supportedTypes.includes(file.type.toLowerCase())) {
      setStatusMessage('Please select an image file (PNG, JPG, WebP).');
      setStatusIsError(true);
      event.target.value = '';
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setStatusMessage('Choose a profile picture smaller than 2 MB.');
      setStatusIsError(true);
      event.target.value = '';
      return;
    }

    setProfileSaving(true);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        if (typeof reader.result !== 'string') throw new Error('Unable to read this image. Please choose another file.');
        await updateProfile({ avatarDataUrl: reader.result });
        setStatusMessage('Profile picture updated.');
        setStatusIsError(false);
      } catch (error) {
        setStatusMessage(error instanceof Error ? error.message : 'Unable to save your profile picture. Please try again.');
        setStatusIsError(true);
      } finally {
        setProfileSaving(false);
        event.target.value = '';
      }
    };
    reader.onerror = () => {
      setProfileSaving(false);
      setStatusMessage('Unable to read this image. Please choose another file.');
      setStatusIsError(true);
      event.target.value = '';
    };
    reader.onabort = () => {
      setProfileSaving(false);
      setStatusMessage('Reading this image was interrupted. Choose it again when you’re ready.');
      setStatusIsError(true);
      event.target.value = '';
    };
    reader.readAsDataURL(file);
  }

  async function handleRemoveAvatar() {
    if (profileSaving) return;
    setProfileSaving(true);
    try {
      await updateProfile({ avatarDataUrl: null });
      if (fileInputRef.current) fileInputRef.current.value = '';
      setStatusMessage('Profile picture removed.');
      setStatusIsError(false);
    } catch (error) {
      setStatusMessage(error instanceof Error ? error.message : 'Unable to remove your profile picture. Please try again.');
      setStatusIsError(true);
    } finally {
      setProfileSaving(false);
    }
  }

  function handleSignOutAll() {
    signOutCustomer();
    signOut();
    setLogoutConfirmOpen(false);
    navigate('/login', { replace: true });
  }

  return (
    <div className="py-14 sm:py-16 lg:py-[4.375rem]">
      <ScrollReveal>
        <div className="mx-auto max-w-[75rem] px-4 sm:px-6">
          <div className="grid gap-10 lg:grid-cols-12">
            <aside className="lg:col-span-3" aria-label={t('Profile settings navigation')}>
              <nav className="grid w-full grid-cols-3 gap-1 lg:flex lg:flex-col lg:gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('account')}
                  className={`inline-flex min-h-14 w-full min-w-0 flex-col items-center justify-center gap-1 rounded-[10px] px-1.5 py-2 text-center text-[11px] leading-tight font-medium transition-colors cursor-pointer lg:min-h-11 lg:flex-row lg:justify-start lg:gap-2.5 lg:px-4 lg:text-left lg:text-sm ${
                    activeTab === 'account'
                      ? 'bg-[#38BDF8]/25 font-semibold text-black'
                      : 'text-[var(--ink-muted)] hover:bg-[var(--surface-soft)] hover:text-black'
                  }`}
                >
                  <User className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {t('Account')}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('addresses')}
                  className={`inline-flex min-h-14 w-full min-w-0 flex-col items-center justify-center gap-1 rounded-[10px] px-1.5 py-2 text-center text-[11px] leading-tight font-medium transition-colors cursor-pointer lg:min-h-11 lg:flex-row lg:justify-start lg:gap-2.5 lg:px-4 lg:text-left lg:text-sm ${
                    activeTab === 'addresses'
                      ? 'bg-[#38BDF8]/25 font-semibold text-black'
                      : 'text-[var(--ink-muted)] hover:bg-[var(--surface-soft)] hover:text-black'
                  }`}
                >
                  <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {t('Addresses')}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('password')}
                  className={`inline-flex min-h-14 w-full min-w-0 flex-col items-center justify-center gap-1 rounded-[10px] px-1.5 py-2 text-center text-[11px] leading-tight font-medium transition-colors cursor-pointer lg:min-h-11 lg:flex-row lg:justify-start lg:gap-2.5 lg:px-4 lg:text-left lg:text-sm ${
                    activeTab === 'password'
                      ? 'bg-[#38BDF8]/25 font-semibold text-black'
                      : 'text-[var(--ink-muted)] hover:bg-[var(--surface-soft)] hover:text-black'
                  }`}
                >
                  <KeyRound className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {t('Change Password')}
                </button>
              </nav>
            </aside>

            <div className="max-w-3xl lg:col-span-9">
            {/* Avatar + Picture Upload Header */}
            <div className="flex flex-wrap items-center gap-6 pb-8 border-b border-[var(--line)]">
              <ProfileAvatar
                name={isSignedIn ? activeName : undefined}
                avatarUrl={activeAvatar}
                size="lg"
                showOnline={isSignedIn}
              />

              <div className="min-w-0 flex-1">
                <h1 className="heading-style-h4">{activeName}</h1>
                <p className="text-size-small mt-1">{activeEmail}</p>

                <div className="mt-4 flex flex-wrap items-center gap-2.5">
                  <input
                    ref={fileInputRef}
                    id="profile-avatar-upload"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    disabled={profileSaving}
                    onChange={handleAvatarUpload}
                    className="sr-only"
                  />
                  <label
                    htmlFor="profile-avatar-upload"
                    className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[var(--line)] bg-[#FEFEFE] px-3.5 py-1.5 text-xs font-semibold text-black transition-colors hover:bg-[#38BDF8] cursor-pointer"
                  >
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    {t(profileSaving ? 'Saving…' : 'Upload Picture')}
                  </label>
                  {activeAvatar && (
                    <button
                      type="button"
                      onClick={() => void handleRemoveAvatar()}
                      disabled={profileSaving}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface-soft)] px-3 py-1.5 text-xs font-medium text-[var(--ink-muted)] hover:border-[var(--line-strong)] hover:text-black cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      {t('Remove')}
                    </button>
                  )}
                </div>
              </div>
            </div>

            {statusMessage && (
              <p
                role={statusIsError ? 'alert' : 'status'}
                className={`mt-5 rounded-xl px-4 py-2.5 text-xs font-semibold ${statusIsError ? 'border border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]' : 'bg-[#38BDF8]/25 text-black'}`}
              >
                {t(statusMessage)}
              </p>
            )}

            {activeTab === 'account' ? (
              <div className="mt-8 space-y-10">
                <section aria-labelledby="personal-details-heading">
                  <h2 id="personal-details-heading" className="heading-style-h5">
                    {t('Personal details')}
                  </h2>

                  <div className="mt-4 divide-y divide-[var(--line)] border-t border-b border-[var(--line)]">
                    {/* Name Row */}
                    <div className="flex flex-wrap items-center justify-between gap-4 py-4">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-black">{t('Name')}</p>
                        {editingField === 'name' ? (
                          <form onSubmit={handleSaveField} className="mt-2 flex flex-wrap gap-2">
                            <input
                              type="text"
                              aria-label={t('Edit profile name')}
                              maxLength={80}
                              value={fieldValue}
                              onChange={(e) => setFieldValue(e.target.value)}
                              className="h-10 flex-1 rounded-[10px] border border-[var(--line-strong)] bg-[var(--paper)] px-3.5 text-sm text-black"
                            />
                            <button
                              type="submit"
                              disabled={profileSaving}
                              className="min-h-11 rounded-lg bg-[#38BDF8] px-3.5 py-1.5 text-xs font-semibold text-black hover:bg-[#0EA5E9] cursor-pointer disabled:cursor-wait disabled:opacity-60"
                            >
                              {t(profileSaving ? 'Saving…' : 'Save')}
                            </button>
                            <button
                              type="button"
                              disabled={profileSaving}
                              onClick={() => setEditingField(null)}
                              className="min-h-11 rounded-lg border border-[var(--line)] px-3 py-1.5 text-xs text-[var(--ink-muted)] cursor-pointer"
                            >
                              {t('Cancel')}
                            </button>
                          </form>
                        ) : (
                          <p className="text-size-small mt-0.5">{activeName}</p>
                        )}
                      </div>
                      {editingField !== 'name' && (
                        <button
                          type="button"
                          onClick={() => startEdit('name', isSignedIn ? activeName : '')}
                          className="inline-flex min-h-11 items-center rounded-lg px-2 text-sm font-medium text-black hover:underline cursor-pointer"
                        >
                          {t('Edit')}
                        </button>
                      )}
                    </div>

                    {/* Email Row */}
                    <div className="flex flex-wrap items-center justify-between gap-4 py-4">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-black">{t('Email address')}</p>
                        {editingField === 'email' && emailVerificationTarget ? (
                          <form onSubmit={handleVerifyEmailChange} className="mt-2 space-y-2">
                            <p className="text-sm text-[var(--ink-muted)]">Enter the six-digit code sent to <span className="break-all font-semibold text-black">{emailVerificationTarget}</span>.</p>
                            <div className="flex flex-wrap gap-2">
                              <input
                                type="text"
                                inputMode="numeric"
                                autoComplete="one-time-code"
                                aria-label={t('Email verification code')}
                                maxLength={6}
                                value={emailVerificationCode}
                                onChange={(event) => setEmailVerificationCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                                className="h-10 min-w-0 flex-1 rounded-[10px] border border-[var(--line-strong)] bg-[var(--paper)] px-3.5 text-sm tracking-[0.25em] text-black"
                              />
                              <button type="submit" disabled={profileSaving} className="min-h-11 rounded-lg bg-[#38BDF8] px-3.5 py-1.5 text-xs font-semibold text-black hover:bg-[#0EA5E9] disabled:cursor-wait disabled:opacity-60">
                                {t(profileSaving ? 'Verifying…' : 'Verify email')}
                              </button>
                              <button type="button" disabled={profileSaving} onClick={() => { setEmailVerificationTarget(null); setEmailVerificationCode(''); setStatusMessage(null); }} className="min-h-11 rounded-lg border border-[var(--line)] px-3 py-1.5 text-xs text-[var(--ink-muted)] disabled:opacity-60">
                                {t('Cancel')}
                              </button>
                            </div>
                          </form>
                        ) : editingField === 'email' ? (
                          <form onSubmit={handleSaveField} className="mt-2 flex flex-wrap gap-2">
                            <input
                              type="email"
                              aria-label={t('Edit email address')}
                              maxLength={120}
                              value={fieldValue}
                              onChange={(e) => setFieldValue(e.target.value)}
                              className="h-10 flex-1 rounded-[10px] border border-[var(--line-strong)] bg-[var(--paper)] px-3.5 text-sm text-black"
                            />
                            <button
                              type="submit"
                              disabled={profileSaving}
                              className="min-h-11 rounded-lg bg-[#38BDF8] px-3.5 py-1.5 text-xs font-semibold text-black hover:bg-[#0EA5E9] cursor-pointer disabled:cursor-wait disabled:opacity-60"
                            >
                              {t(profileSaving ? 'Sending…' : 'Save')}
                            </button>
                            <button
                              type="button"
                              disabled={profileSaving}
                              onClick={() => { setEditingField(null); setEmailVerificationTarget(null); setEmailVerificationCode(''); }}
                              className="min-h-11 rounded-lg border border-[var(--line)] px-3 py-1.5 text-xs text-[var(--ink-muted)] cursor-pointer"
                            >
                              {t('Cancel')}
                            </button>
                          </form>
                        ) : (
                          <p className="text-size-small mt-0.5">{activeEmail}</p>
                        )}
                      </div>
                      {editingField !== 'email' && (
                        <button
                          type="button"
                          onClick={() => startEdit('email', isSignedIn ? activeEmail : '')}
                          className="inline-flex min-h-11 items-center rounded-lg px-2 text-sm font-medium text-black hover:underline cursor-pointer"
                        >
                          {t('Edit')}
                        </button>
                      )}
                    </div>

                    {customerSession && (
                      <div className="flex flex-wrap items-center justify-between gap-4 py-4">
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-black">{t('Phone number')}</p>
                          {editingField === 'phone' ? (
                            <form onSubmit={handleSaveField} className="mt-2 flex flex-wrap gap-2">
                              <input
                                type="tel"
                                inputMode="numeric"
                                aria-label={t('Phone number')}
                                maxLength={11}
                                placeholder={t('Your phone number')}
                                value={fieldValue}
                                onChange={(event) => setFieldValue(sanitizePhPhone(event.target.value))}
                                className="h-10 flex-1 rounded-[10px] border border-[var(--line-strong)] bg-[var(--paper)] px-3.5 text-sm text-black"
                              />
                              <button
                                type="submit"
                              disabled={profileSaving}
                              className="min-h-11 rounded-lg bg-[#38BDF8] px-3.5 py-1.5 text-xs font-semibold text-black hover:bg-[#0EA5E9] cursor-pointer disabled:cursor-wait disabled:opacity-60"
                              >
                                {t(profileSaving ? 'Saving…' : 'Save')}
                              </button>
                              <button
                                type="button"
                                disabled={profileSaving}
                                onClick={() => setEditingField(null)}
                              className="min-h-11 rounded-lg border border-[var(--line)] px-3 py-1.5 text-xs text-[var(--ink-muted)] cursor-pointer"
                              >
                                {t('Cancel')}
                              </button>
                            </form>
                          ) : (
                            <p className="text-size-small mt-0.5">{customerSession.phoneNumber || t('Not provided')}</p>
                          )}
                        </div>
                        {editingField !== 'phone' && (
                          <button
                            type="button"
                            onClick={() => startEdit('phone', customerSession.phoneNumber ?? '')}
                            className="inline-flex min-h-11 items-center rounded-lg px-2 text-sm font-medium text-black hover:underline cursor-pointer"
                          >
                            {t('Edit')}
                          </button>
                        )}
                      </div>
                    )}

                  </div>
                </section>

                <section aria-labelledby="manage-account-heading">
                  <h2 id="manage-account-heading" className="heading-style-h5">
                    {t('Manage account')}
                  </h2>

                  <div className="mt-4 divide-y divide-[var(--line)] border-t border-b border-[var(--line)]">
                    <div className="flex items-center justify-between gap-4 py-4">
                      <div>
                        <p className="text-sm font-medium text-black">
                          {t(isSignedIn ? 'Sign out of this browser' : 'Sign in to your account')}
                        </p>
                        <p className="text-size-small mt-0.5">
                          {isSignedIn
                            ? t('Clears your active session on this browser.')
                            : t('Sign in with Google to save favorites and order requests.')}
                        </p>
                      </div>
                      {isSignedIn ? (
                        <button
                          type="button"
                          onClick={() => setLogoutConfirmOpen(true)}
                          className="inline-flex min-h-11 items-center rounded-lg px-2 text-sm font-semibold text-[#A3003D] hover:underline cursor-pointer"
                        >
                          {t('Sign Out')}
                        </button>
                      ) : (
                        <Link
                          to="/login"
                          className="btn-lime-clean shrink-0 whitespace-nowrap font-semibold"
                        >
                          {t('Sign In')}
                        </Link>
                      )}
                    </div>
                  </div>
                </section>
              </div>
            ) : activeTab === 'addresses' ? (
              <div className="mt-8 space-y-6">
                <section aria-labelledby="addresses-heading">
                  <h2 id="addresses-heading" className="heading-style-h5">{t('Addresses')}</h2>
                  <p className="text-size-small mt-2">
                    {t('Save delivery or pickup addresses for your requests.')}
                  </p>

                  {customerSession ? (
                    <>
                      {(customerSession.addresses ?? []).length < 5 ? (
                        <button
                          type="button"
                          onClick={() => setAddressPickerOpen((open) => !open)}
                          className="mt-5 min-h-11 rounded-lg bg-[#38BDF8] px-4 py-2.5 text-sm font-semibold text-black transition-colors hover:bg-[#0EA5E9]"
                        >
                          {t(addressPickerOpen ? 'Cancel adding address' : 'Add Address')}
                        </button>
                      ) : (
                        <p className="mt-5 rounded-xl border border-[var(--line)] bg-[var(--surface-soft)] px-4 py-3 text-sm text-[var(--ink-muted)]">
                          {t('You can save up to five addresses.')}
                        </p>
                      )}

                      {addressPickerOpen && (customerSession.addresses ?? []).length < 5 && (
                        <CustomerAddressMapPicker
                          initialPhoneNumber={customerSession.phoneNumber}
                          onSave={handleSaveAddress}
                          onCancel={() => setAddressPickerOpen(false)}
                        />
                      )}

                      <div className="mt-6 space-y-3">
                        {(customerSession.addresses ?? []).length > 0 ? (
                          customerSession.addresses?.map((address, index) => {
                            const addressKey = typeof address === 'string' ? `${index}-${address}` : address.id;
                            const addressLabel = typeof address === 'string' ? t('Saved address') : address.label;
                            return (
                            <div
                              key={addressKey}
                              className="relative flex items-start justify-between gap-4 rounded-xl border border-[var(--line)] bg-[var(--surface-soft)] p-4"
                            >
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-[var(--ink-strong)]">
                                  {addressLabel}
                                </p>
                                <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-[var(--ink-strong)]">
                                  {typeof address === 'string' ? address : address.address}
                                </p>
                                {typeof address !== 'string' && (
                                  <p className="mt-1 font-mono text-xs text-[var(--ink-muted)]">
                                    {address.latitude.toFixed(6)}, {address.longitude.toFixed(6)}
                                  </p>
                                )}
                                {typeof address !== 'string' && address.phoneNumber && (
                                  <p className="mt-1 text-xs text-[var(--ink-muted)]">
                                    {t('Phone number')}: {address.phoneNumber}
                                  </p>
                                )}
                              </div>
                              <div className="relative shrink-0" data-address-menu>
                                <button
                                  type="button"
                                  aria-label={`${t('Address actions')}: ${addressLabel}`}
                                  aria-haspopup="menu"
                                  aria-expanded={openAddressMenuKey === addressKey}
                                  onClick={() => setOpenAddressMenuKey((openKey) => openKey === addressKey ? null : addressKey)}
                                  className="grid h-11 w-11 place-items-center rounded-full text-[var(--ink-muted)] transition-colors hover:bg-white hover:text-[var(--ink-strong)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1683a2]"
                                >
                                  <MoreVertical size={19} aria-hidden="true" />
                                </button>
                                {openAddressMenuKey === addressKey && (
                                  <div role="menu" className="absolute right-0 top-full z-20 mt-1 min-w-36 rounded-xl border border-[var(--line)] bg-white p-1.5 shadow-xl">
                                    <button
                                      type="button"
                                      role="menuitem"
                                      onClick={() => {
                                        setOpenAddressMenuKey(null);
                                        setAddressPendingDelete({ index, label: addressLabel });
                                      }}
                                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium text-[#A3003D] transition-colors hover:bg-[#A3003D]/5"
                                    >
                                      <Trash2 size={15} aria-hidden="true" />
                                      {t('Remove')}
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                            );
                          })
                        ) : (
                          <p className="rounded-xl border border-dashed border-[var(--line)] px-4 py-6 text-sm text-[var(--ink-muted)]">
                            {t('No saved addresses yet.')}
                          </p>
                        )}
                      </div>
                    </>
                  ) : (
                    <p className="mt-5 rounded-xl border border-[var(--line)] px-4 py-5 text-sm text-[var(--ink-muted)]">
                      {t('Sign in to manage addresses.')}
                    </p>
                  )}
                </section>
              </div>
            ) : (
              <div className="mt-8">
                <section aria-labelledby="change-password-heading">
                  <h2 id="change-password-heading" className="heading-style-h5">{t('Change Password')}</h2>
                  {customerSession?.provider === 'google' ? (
                    <div className="mt-4 rounded-2xl border border-[var(--line)] bg-[var(--surface-soft)] p-5">
                      <p className="text-sm leading-6 text-[var(--ink-muted)]">
                        {t('Google manages this account password. Change it in your Google Account settings.')}
                      </p>
                      <a
                        href="https://myaccount.google.com/security"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-4 inline-flex items-center rounded-lg bg-[#38BDF8] px-4 py-2.5 text-sm font-semibold text-black transition-colors hover:bg-[#0EA5E9]"
                      >
                        {t('Manage Google password')}
                      </a>
                    </div>
                  ) : customerSession?.provider === 'email' ? (
                    <div className="mt-4 max-w-xl">
                      <p className="mb-4 text-sm leading-6 text-[var(--ink-muted)]">
                        {t('Use your current password to set a new one. Other signed-in sessions will be signed out.')}
                      </p>
                      <form onSubmit={handleChangePassword} className="space-y-4">
                        <div className="space-y-1.5">
                          <label htmlFor="current-password" className="text-sm font-medium text-[var(--ink-strong)]">{t('Current password')}</label>
                          <input
                            id="current-password"
                            type="password"
                            autoComplete="current-password"
                            minLength={1}
                            maxLength={128}
                            required
                            value={currentPassword}
                            onChange={(event) => { setCurrentPassword(event.target.value); setPasswordError(null); }}
                            className="h-12 w-full rounded-xl border border-[var(--line)] bg-white px-4 text-sm text-[var(--ink-strong)] focus:border-[#1683a2] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/25"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label htmlFor="new-password" className="text-sm font-medium text-[var(--ink-strong)]">{t('New password')}</label>
                          <input
                            id="new-password"
                            type="password"
                            autoComplete="new-password"
                            minLength={8}
                            maxLength={128}
                            required
                            value={newPassword}
                            onChange={(event) => { setNewPassword(event.target.value); setPasswordError(null); }}
                            className="h-12 w-full rounded-xl border border-[var(--line)] bg-white px-4 text-sm text-[var(--ink-strong)] focus:border-[#1683a2] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/25"
                          />
                          <p className="text-xs text-[var(--ink-muted)]">{t('Use at least 8 characters.')}</p>
                        </div>
                        <div className="space-y-1.5">
                          <label htmlFor="confirm-new-password" className="text-sm font-medium text-[var(--ink-strong)]">{t('Confirm new password')}</label>
                          <input
                            id="confirm-new-password"
                            type="password"
                            autoComplete="new-password"
                            minLength={8}
                            maxLength={128}
                            required
                            value={confirmNewPassword}
                            onChange={(event) => { setConfirmNewPassword(event.target.value); setPasswordError(null); }}
                            className="h-12 w-full rounded-xl border border-[var(--line)] bg-white px-4 text-sm text-[var(--ink-strong)] focus:border-[#1683a2] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/25"
                          />
                        </div>
                        {passwordError && (
                          <p role="alert" className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#B91C1C]">
                            {t(passwordError)}
                          </p>
                        )}
                        <button
                          type="submit"
                          disabled={passwordSaving}
                          className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#38BDF8] px-5 py-2.5 text-sm font-semibold text-black transition-colors hover:bg-[#0EA5E9] disabled:cursor-wait disabled:opacity-60"
                        >
                          {t(passwordSaving ? 'Changing password…' : 'Change Password')}
                        </button>
                      </form>
                    </div>
                  ) : (
                    <p className="mt-4 rounded-xl border border-[var(--line)] px-4 py-5 text-sm leading-6 text-[var(--ink-muted)]">
                      {t('Sign in as a customer to manage password settings.')}
                    </p>
                  )}
                </section>
              </div>
            )}
            </div>
          </div>
        </div>
      </ScrollReveal>
      <StudioModal
        open={Boolean(addressPendingDelete)}
        onClose={() => setAddressPendingDelete(null)}
        title={t('Delete address?')}
        variant="dialog"
        ariaLabel={t('Delete address?')}
        footer={
          <div className="flex justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setAddressPendingDelete(null)}
              className="rounded-xl border border-[var(--line)] bg-white px-4 py-2.5 text-sm font-medium text-[var(--ink-strong)] transition-colors hover:bg-[var(--surface-soft)]"
            >
              {t('Cancel')}
            </button>
            <button
              type="button"
              onClick={() => {
                if (addressPendingDelete) confirmRemoveAddress(addressPendingDelete.index);
              }}
              className="rounded-xl bg-[#A3003D] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#830031]"
            >
              {t('Delete')}
            </button>
          </div>
        }
      >
        <p className="text-sm leading-relaxed text-[var(--ink-muted)]">
          {t('Are you sure you want to remove this address?')} {addressPendingDelete?.label}
        </p>
      </StudioModal>
      <StudioModal
        open={logoutConfirmOpen}
        onClose={() => setLogoutConfirmOpen(false)}
        title={t('Confirm sign out')}
        variant="dialog"
        ariaLabel={t('Confirm sign out')}
        footer={
          <div className="flex justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setLogoutConfirmOpen(false)}
              className="rounded-xl border border-[var(--line)] bg-white px-4 py-2.5 text-sm font-medium text-[var(--ink-strong)] transition-colors hover:bg-[var(--surface-soft)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1683a2]"
            >
              {t('Cancel')}
            </button>
            <button
              type="button"
              onClick={handleSignOutAll}
              className="rounded-xl bg-[#A3003D] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#830031] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A3003D]"
            >
              {t('Sign Out')}
            </button>
          </div>
        }
      >
        <p className="text-sm leading-relaxed text-[var(--ink-muted)]">
          {t('Are you sure you want to sign out? You will need to log in again to use your account.')}
        </p>
      </StudioModal>
    </div>
  );
}
