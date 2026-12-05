// Admin settings: profile photo and details, password change and notification preferences.

import { useRef, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faCamera,
  faCircleCheck,
  faFloppyDisk,
  faLock,
} from '@fortawesome/free-solid-svg-icons';
import Avatar from '../../components/shared/Avatar/Avatar.jsx';
import Button from '../../components/shared/Button/Button.jsx';
import FormField from '../../components/shared/FormField/FormField.jsx';
import Modal from '../../components/shared/Modal/Modal.jsx';
import { Feedback } from '../../components/center/CenterUI.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { loadSession } from '../../services/auth/session.js';
import { callAdmin } from '../../services/crud/adminService.js';
import useAdminQuery, { errorText } from './useAdminQuery.js';
import { fieldMessage } from '../../utils/fieldMessage.js';
import { QueryState } from './AdminUI.jsx';
import './Settings.css';

// Dialog that changes the admin password.
function PasswordModal({ onClose }) {
  const { t } = useLanguage();
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [error, setError] = useState('');
  const [fields, setFields] = useState({});
  const [saving, setSaving] = useState(false);

  // Updates one field of the password form and clears its error.
  const set = (key, value) => {
    setForm((previous) => ({ ...previous, [key]: value }));
    setFields((previous) => (previous[key] ? { ...previous, [key]: undefined } : previous));
  };

  // Checks the required fields and the password match, then saves them.
  async function submit(event) {
    event.preventDefault();
    const invalid = {};
    if (!form.currentPassword) invalid.currentPassword = 'required';
    if (!form.newPassword) invalid.newPassword = 'required';
    if (!form.confirm) invalid.confirm = 'required';
    else if (form.newPassword !== form.confirm) invalid.confirm = 'passwordMismatch';
    setFields(invalid);
    if (Object.keys(invalid).length) {
      setError('');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await callAdmin('changeAdminPassword', {
        currentPassword: form.currentPassword,
        newPassword: form.newPassword,
      });
      onClose();
    } catch (failure) {
      // Map the credential failures to copy that fits this form, and fall back
      // to the shared admin text for anything else.
      setFields(failure?.fields || {});
      if (failure?.code === 'invalidCredentials') setError(t('admin.changePassword.wrongCurrent'));
      else if (failure?.code === 'password' || failure?.code === 'validation') setError(t('admin.changePassword.tooShort'));
      else setError(errorText(t, failure));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      isOpen
      size="sm"
      title={t('admin.changePassword.title')}
      onClose={saving ? undefined : onClose}
      footer={
        <>
          <Button variant="outline" disabled={saving} onClick={onClose}>
            {t('center.cancel')}
          </Button>
          <Button type="submit" form="change-password-form" loading={saving}>
            {t('admin.changePassword.submit')}
          </Button>
        </>
      }
    >
      <form id="change-password-form" className="admin-form" onSubmit={submit} noValidate>
        <FormField
          label={t('admin.changePassword.current')}
          type="password"
          required
          error={fields.currentPassword ? fieldMessage(t, fields.currentPassword) : undefined}
          showPasswordToggle
          value={form.currentPassword}
          onChange={(value) => set('currentPassword', value)}
          disabled={saving}
          autoComplete="current-password"
        />
        <FormField
          label={t('admin.changePassword.new')}
          type="password"
          required
          error={fields.newPassword ? fieldMessage(t, fields.newPassword) : undefined}
          showPasswordToggle
          value={form.newPassword}
          onChange={(value) => set('newPassword', value)}
          disabled={saving}
          autoComplete="new-password"
        />
        <FormField
          label={t('admin.changePassword.confirm')}
          type="password"
          required
          error={fields.confirm ? fieldMessage(t, fields.confirm) : undefined}
          showPasswordToggle
          value={form.confirm}
          onChange={(value) => set('confirm', value)}
          disabled={saving}
          autoComplete="new-password"
        />
        <Feedback error>{error}</Feedback>
      </form>
    </Modal>
  );
}

// Only the name and the phone are editable: the API accepts those two on the
// settings record (the email change belongs to another endpoint).
function ProfileModal({ profile, onClose, onSaved }) {
  const { t } = useLanguage();
  const [form, setForm] = useState({
    name: profile.name || '',
    phone: profile.phone || '',
  });
  const [error, setError] = useState('');
  const [fields, setFields] = useState({});
  const [saving, setSaving] = useState(false);

  // Updates one field of the profile form and clears its error.
  const set = (key, value) => {
    setForm((previous) => ({ ...previous, [key]: value }));
    setFields((previous) => (previous[key] ? { ...previous, [key]: undefined } : previous));
  };

  // Validates and saves the admin profile.
  async function submit(event) {
    event.preventDefault();
    if (!form.name.trim()) {
      setFields({ name: 'required' });
      return;
    }
    setSaving(true);
    setError('');
    setFields({});
    try {
      const saved = await callAdmin('saveAdminSettings', { profile: form });
      onSaved(saved?.profile);
    } catch (failure) {
      setFields(failure?.fields || {});
      setError(errorText(t, failure));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      isOpen
      size="sm"
      title={t('admin.settingsPage.editProfileTitle')}
      onClose={saving ? undefined : onClose}
      footer={
        <>
          <Button variant="outline" disabled={saving} onClick={onClose}>
            {t('center.cancel')}
          </Button>
          <Button type="submit" form="edit-profile-form" loading={saving}>
            {t('admin.settingsPage.saveChanges')}
          </Button>
        </>
      }
    >
      <form id="edit-profile-form" className="admin-form" onSubmit={submit} noValidate>
        <FormField
          label={t('admin.settingsPage.fullName')}
          required
          error={fields.name ? fieldMessage(t, fields.name) : undefined}
          value={form.name}
          onChange={(value) => set('name', value)}
          disabled={saving}
          autoComplete="name"
        />
        <FormField
          label={t('admin.settingsPage.phone')}
          error={fields.phone ? fieldMessage(t, fields.phone) : undefined}
          value={form.phone}
          onChange={(value) => set('phone', value)}
          disabled={saving}
          autoComplete="tel"
        />
        <Feedback error>{error}</Feedback>
      </form>
    </Modal>
  );
}

// Admin profile, password and notification preferences.
function AdminSettings() {
  const { t, language } = useLanguage();
  const state = useAdminQuery('getAdminSettings');
  const [saving, setSaving] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [notifications, setNotifications] = useState(null);
  const [notice, setNotice] = useState(null);
  const photoInput = useRef(null);
  // The admin layout owns the header/sidebar identity; saved edits update it.
  const { updateAccount } = useOutletContext() || {};
  // Reading the clock during render is a side effect; snapshot it once.
  const [now] = useState(() => Date.now());

  const data = state.data;
  const profile = data?.profile ?? {};
  // Local edits overlay the fetched values until the save round-trip completes.
  const notifs = notifications ?? data?.notifications ?? {};

  // Flips one notification switch.
  const toggleNotification = (key) => {
    setNotice(null);
    setNotifications((previous) => {
      const base = previous ?? data?.notifications ?? {};
      return { ...base, [key]: !base[key] };
    });
  };

  // Saves the notification switches.
  async function save() {
    setSaving(true);
    setNotice(null);
    try {
      await callAdmin('saveAdminSettings', { notifications: notifs });
      setNotifications(null);
      setNotice({ error: false, text: t('admin.settingsPage.saved') });
      state.reload();
    } catch (failure) {
      setNotice({ error: true, text: errorText(t, failure) });
    } finally {
      setSaving(false);
    }
  }

  // The photo is applied on its own instead of joining the notifications form,
  // so it uploads and saves in one go and the new portrait shows immediately.
  async function changePhoto(event) {
    const file = event.target.files?.[0];
    // Reset the input so picking the same file again still triggers change.
    event.target.value = '';
    if (!file) return;

    setPhotoBusy(true);
    setNotice(null);
    try {
      const imageUrl = await callAdmin('prepareAdminImage', file);
      await callAdmin('saveAdminSettings', { profile: { imageUrl } });
      updateAccount?.({ imageUrl });
      setNotice({ error: false, text: t('admin.settingsPage.photoUpdated') });
      state.reload();
    } catch (failure) {
      setNotice({ error: true, text: errorText(t, failure) });
    } finally {
      setPhotoBusy(false);
    }
  }

  const notificationItems = [
    'approvalRequests',
    'appointmentUpdates',
    'reportedReviews',
    'systemAlerts',
  ];

  // The single admin role reads as "Super Admin" in the interface.
  const roleLabel =
    !profile.role || profile.role.toLowerCase() === 'admin'
      ? t('admin.settingsPage.superAdmin')
      : profile.role;

  // The stored session records when this sign-in happened, which is the only
  // real sign-in time available: the account row has no login timestamp.
  const signedInAt = loadSession()?.authenticatedAt ?? null;
  const lastSignIn = profile.lastSignIn ?? (signedInAt ? new Date(signedInAt).toISOString() : null);

  // Last sign-in as a short label.
  const formatLastSignIn = (value) => {
    if (!value) return '—';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    const time = new Intl.DateTimeFormat(language, {
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
    const day = date.toDateString() === new Date(now).toDateString()
      ? t('admin.settingsPage.today')
      : new Intl.DateTimeFormat(language, {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        }).format(date);
    return `${day}, ${time}`;
  };

  return (
    <div className="admin-settings">
      <header className="admin-settings__header">
        <div className="admin-settings__intro">
          <h1>{t('admin.settingsPage.title')}</h1>
          <p className="admin-settings__tagline">{t('admin.settingsPage.subtitle')}</p>
          <p className="admin-settings__hint">{t('admin.settingsPage.subtitleHint')}</p>
        </div>
        <Button icon={faFloppyDisk} onClick={save} loading={saving} disabled={!data}>
          {t('admin.settingsPage.saveChanges')}
        </Button>
      </header>

      {notice && (
        <Feedback error={notice.error} onDismiss={() => setNotice(null)}>
          {notice.text}
        </Feedback>
      )}

      <QueryState state={state}>
        <div className="admin-settings__layout">
          <div className="admin-settings__main">
            <section className="admin-settings__card">
              <div className="admin-settings__card-head">
                <h2>{t('admin.settingsPage.profileInfo')}</h2>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!data}
                  onClick={() => setShowProfile(true)}
                >
                  {t('admin.settingsPage.edit')}
                </Button>
              </div>

              <div className="admin-profile">
                <div className="admin-profile__identity">
                  <span className="admin-profile__avatar">
                    <Avatar
                      src={profile.imageUrl}
                      name={profile.name}
                      email={profile.email}
                      size="lg"
                    />
                    <button
                      type="button"
                      className="admin-profile__photo-btn"
                      aria-label={t('admin.settingsPage.changePhoto')}
                      title={t('admin.settingsPage.changePhoto')}
                      disabled={!data || photoBusy || saving}
                      onClick={() => photoInput.current?.click()}
                    >
                      {photoBusy ? (
                        <span className="admin-profile__photo-spinner" aria-hidden="true" />
                      ) : (
                        <FontAwesomeIcon icon={faCamera} aria-hidden="true" />
                      )}
                    </button>
                    <input
                      ref={photoInput}
                      className="admin-profile__photo-input"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      disabled={!data || photoBusy || saving}
                      onChange={changePhoto}
                    />
                  </span>
                  <strong className="admin-profile__name">{profile.name || '—'}</strong>
                  <span className="admin-profile__role">{roleLabel}</span>
                  {profile.verified && (
                    <span className="admin-profile__verified">
                      <FontAwesomeIcon icon={faCircleCheck} aria-hidden="true" />
                      {t('admin.settingsPage.verified')}
                    </span>
                  )}
                </div>

                <dl className="admin-settings__fields">
                  <div>
                    <dt>{t('admin.settingsPage.fullName')}</dt>
                    <dd>{profile.name || '—'}</dd>
                  </div>
                  <div>
                    <dt>{t('admin.settingsPage.phone')}</dt>
                    <dd>{profile.phone || '—'}</dd>
                  </div>
                  <div>
                    <dt>{t('admin.settingsPage.email')}</dt>
                    <dd>{profile.email || '—'}</dd>
                  </div>
                  <div>
                    <dt>{t('admin.settingsPage.role')}</dt>
                    <dd>{roleLabel}</dd>
                  </div>
                </dl>
              </div>

              <dl className="admin-settings__fields admin-settings__fields--meta">
                <div>
                  <dt>{t('admin.settingsPage.lastSignInLabel')}</dt>
                  <dd>{formatLastSignIn(lastSignIn)}</dd>
                </div>
                <div>
                  <dt>{t('admin.settingsPage.locationLabel')}</dt>
                  <dd>{profile.location || '—'}</dd>
                </div>
                <div>
                  <dt>{t('admin.settingsPage.adminIdLabel')}</dt>
                  <dd>{profile.adminId || '—'}</dd>
                </div>
              </dl>
            </section>

            <section className="admin-settings__card">
              <h2>{t('admin.settingsPage.security')}</h2>
              <div className="admin-security">
                <div className="admin-security__actions">
                  <Button variant="outline" icon={faLock} onClick={() => setShowPassword(true)}>
                    {t('admin.settingsPage.changePassword')}
                  </Button>
                </div>
              </div>
            </section>
          </div>

          <section className="admin-settings__card">
            <h2>{t('admin.settingsPage.notifications')}</h2>
            <div className="admin-pref-list">
              {notificationItems.map((key) => (
                <label key={key} className="admin-pref">
                  <input
                    type="checkbox"
                    checked={notifs[key] ?? false}
                    onChange={() => toggleNotification(key)}
                  />
                  <span className="admin-pref__switch" aria-hidden="true" />
                  <span className="admin-pref__text">
                    <strong>{t(`admin.settingsPage.${key}`)}</strong>
                    <span>{t(`admin.settingsPage.${key}Hint`)}</span>
                  </span>
                </label>
              ))}
            </div>
          </section>
        </div>
      </QueryState>

      {showPassword && <PasswordModal onClose={() => setShowPassword(false)} />}

      {showProfile && (
        <ProfileModal
          profile={profile}
          onClose={() => setShowProfile(false)}
          onSaved={(saved) => {
            setShowProfile(false);
            // Mirror the saved name in the header and sidebar right away.
            if (saved?.name) updateAccount?.({ name: saved.name });
            setNotice({ error: false, text: t('admin.settingsPage.saved') });
            state.reload();
          }}
        />
      )}
    </div>
  );
}

export default AdminSettings;
