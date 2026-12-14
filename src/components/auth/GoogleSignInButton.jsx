// Custom "Continue with Google" button. It owns every visual detail (theme,
// language, direction, size, states) and leaves the credential exchange to the
// caller, so the existing GIS challenge/nonce/verifier flow stays unchanged.

import { useLanguage } from '../../context/LanguageContext.jsx';

import googleLogo from '../../../assets/logo/google-g.svg';
import './GoogleSignInButton.css';

// Sizing props accept a CSS length or a number of pixels.
function toLength(value) {
  if (value === undefined || value === null || value === '') return undefined;
  return typeof value === 'number' ? `${value}px` : value;
}

// Reusable button: visuals come from CSS variables, the label from the
// language context, and the click is forwarded to the caller's GIS trigger.
function GoogleSignInButton({
  onClick,
  loading = false,
  disabled = false,
  className = '',
  // Set when another control owns the action (Google's own button is layered
  // above this one): the copy then stays visible but leaves the tab order and
  // the accessibility tree.
  ariaHidden = false,
  width,
  height,
  padding,
  borderRadius,
  fontSize,
  logoSize,
  gap,
}) {
  const { t } = useLanguage();

  // Optional overrides; unset values fall back to the CSS defaults.
  const sizing = {
    '--pg-google-button-width': toLength(width),
    '--pg-google-button-height': toLength(height),
    '--pg-google-button-padding': toLength(padding),
    '--pg-google-button-radius': toLength(borderRadius),
    '--pg-google-button-font-size': toLength(fontSize),
    '--pg-google-button-logo-size': toLength(logoSize),
    '--pg-google-button-gap': toLength(gap),
  };

  return (
    <button
      type="button"
      className={[
        'pg-google-button',
        loading ? 'pg-google-button--loading' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      style={sizing}
      onClick={onClick}
      disabled={disabled || loading}
      tabIndex={ariaHidden ? -1 : undefined}
      aria-hidden={ariaHidden || undefined}
      aria-busy={loading || undefined}
    >
      <span className="pg-google-button__content">
        {/* The four-color Google G is decorative: the label names the action,
            and the logo position follows the document direction. */}
        <img
          className="pg-google-button__logo"
          src={googleLogo}
          alt=""
          aria-hidden="true"
          draggable="false"
        />

        <span className="pg-google-button__label">{t('auth.googleSignIn')}</span>
      </span>

      {loading && (
        <span className="pg-google-button__loader" aria-hidden="true">
          <span className="pg-google-button__spinner" />
        </span>
      )}
    </button>
  );
}

export default GoogleSignInButton;
