import { useState, useEffect, type FormEvent, type ReactNode } from 'react';
import './AdminSignIn.css';

interface AdminSignInPageProps {
  logo: string;
  healthcareVisual: string;
  onLogin: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  busy: boolean;
  error: string;
  onOpenRegistration?: () => void;
  registrationNode?: ReactNode;
}

export default function AdminSignInPage({
  logo,
  healthcareVisual,
  onLogin,
  busy,
  error,
  onOpenRegistration,
  registrationNode,
}: AdminSignInPageProps) {
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);

  // Prevent page-level scrolling while admin login is displayed
  useEffect(() => {
    document.documentElement.classList.add('admin-login-html');
    return () => {
      document.documentElement.classList.remove('admin-login-html');
    };
  }, []);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    await onLogin(e);
  };

  return (
    <div className="admin-auth-page">
      {/* Global organic curved healthcare shapes spanning the full-page background */}
      <svg
        className="admin-global-curve-top"
        viewBox="0 0 700 380"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          d="M700 0C520 40 380 180 280 260C180 340 80 370 0 380V0H700Z"
          fill="#d1fae5"
          fillOpacity="0.32"
        />
        <path
          d="M700 0C560 60 440 160 340 220C240 280 120 310 0 320V0H700Z"
          fill="#a7f3d0"
          fillOpacity="0.22"
        />
      </svg>

      {/* ==================== 1. LEFT BRANDING PANEL ==================== */}
      <div className="admin-branding-panel">
        <div className="admin-branding-content">
          {/* Top-left MediGo Operations Logo */}
          <div className="admin-brand-header">
            <img src={logo} alt="MediGo" className="admin-brand-logo-img" />
            <div className="admin-brand-text">
              <span className="admin-brand-title">MediGo</span>
              <span className="admin-brand-subtitle">OPERATIONS</span>
            </div>
          </div>

          {/* Headline */}
          <h1 className="admin-hero-heading">
            <span className="heading-line-navy">Smarter Healthcare.</span>
            <span className="heading-line-green">Seamless Operations.</span>
          </h1>

          {/* Description */}
          <p className="admin-hero-description">
            Manage pharmacy partners, delivery operations, and healthcare services from one secure platform.
          </p>

          {/* Three Feature Sections with Icons and Vertical Dividers */}
          <div className="admin-features-bar">
            {/* Feature 1: Pharmacy Management */}
            <div className="admin-feature-col">
              <div className="admin-feature-icon-circle" aria-hidden="true">
                {/* Angled Pill / Capsule Icon */}
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z"/>
                  <path d="m8.5 8.5 7 7"/>
                </svg>
              </div>
              <div className="admin-feature-label">
                <div>Pharmacy</div>
                <div>Management</div>
              </div>
            </div>

            {/* Vertical Divider 1 */}
            <div className="admin-feature-divider" aria-hidden="true" />

            {/* Feature 2: Delivery Operations */}
            <div className="admin-feature-col">
              <div className="admin-feature-icon-circle" aria-hidden="true">
                {/* Delivery Truck Icon */}
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/>
                  <path d="M15 18H9"/>
                  <path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.62l-3.48-4.35A1 1 0 0 0 17.52 8H14"/>
                  <circle cx="17" cy="18" r="2"/>
                  <circle cx="7" cy="18" r="2"/>
                </svg>
              </div>
              <div className="admin-feature-label">
                <div>Delivery</div>
                <div>Operations</div>
              </div>
            </div>

            {/* Vertical Divider 2 */}
            <div className="admin-feature-divider" aria-hidden="true" />

            {/* Feature 3: Secure Administration */}
            <div className="admin-feature-col">
              <div className="admin-feature-icon-circle" aria-hidden="true">
                {/* Shield Check Icon */}
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
                  <path d="m9 12 2 2 4-4"/>
                </svg>
              </div>
              <div className="admin-feature-label">
                <div>Secure</div>
                <div>Administration</div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Healthcare-Themed Visual — Blends naturally with no hard line */}
        <div className="admin-branding-bottom">
          <img
            src={healthcareVisual}
            alt="Better Health For A Brighter Tomorrow"
            className="admin-banner-img"
          />
        </div>
      </div>

      {/* ==================== 2. RIGHT LOGIN CARD ==================== */}
      <div className="admin-form-panel">
        {registrationNode ? (
          registrationNode
        ) : (
          <div className="admin-login-card">
            {/* Centered MediGo Operations Logo */}
            <div className="admin-card-header">
              <img src={logo} alt="MediGo Logo" className="admin-card-logo" />
              <span className="admin-card-brand-sub">MEDIGO OPERATIONS</span>
            </div>

            {/* Heading & Subtitle — LEFT-ALIGNED (Matches Reference Image) */}
            <h2 className="admin-card-heading">Welcome Back</h2>
            <p className="admin-card-subtitle">Sign in to access your admin dashboard.</p>

            <form className="admin-signin-form" onSubmit={handleSubmit}>
              {/* 1. Email Address input with envelope icon */}
              <div className="admin-input-wrapper">
                <label htmlFor="admin-email" className="sr-only">
                  Email Address
                </label>
                <span className="admin-input-icon" aria-hidden="true">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/>
                    <polyline points="22,6 12,13 2,6"/>
                  </svg>
                </span>
                <input
                  id="admin-email"
                  name="email"
                  type="email"
                  autoComplete="username"
                  required
                  placeholder="Email Address"
                  className="admin-form-input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={busy}
                  aria-label="Email Address"
                />
              </div>

              {/* 2. Password input with lock icon & 3. Visibility toggle */}
              <div className="admin-input-wrapper">
                <label htmlFor="admin-password" className="sr-only">
                  Password
                </label>
                <span className="admin-input-icon" aria-hidden="true">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
                    <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
                  </svg>
                </span>
                <input
                  id="admin-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  placeholder="Password"
                  className="admin-form-input admin-password-input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={busy}
                  aria-label="Password"
                />
                <button
                  type="button"
                  className="admin-password-toggle"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  tabIndex={0}
                >
                  {showPassword ? (
                    /* Eye open (click to hide) */
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                      <circle cx="12" cy="12" r="3"/>
                    </svg>
                  ) : (
                    /* Eye off (click to show) - matches reference image when password hidden */
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/>
                      <line x1="1" y1="1" x2="23" y2="23"/>
                    </svg>
                  )}
                </button>
              </div>

              {/* 4. Remember me checkbox */}
              <div className="admin-options-row">
                <label className="admin-checkbox-label">
                  <input
                    type="checkbox"
                    name="remember"
                    id="remember-me"
                    className="admin-checkbox-input"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    disabled={busy}
                  />
                  <span>Remember me</span>
                </label>
              </div>

              {/* Error Message if any */}
              {error && (
                <div className="admin-error-banner" role="alert">
                  <svg className="admin-error-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="10"/>
                    <line x1="12" y1="8" x2="12" y2="12"/>
                    <line x1="12" y1="16" x2="12.01" y2="16"/>
                  </svg>
                  <span>{error}</span>
                </div>
              )}

              {/* 5. Large Dark Emerald Green "Sign In →" button */}
              <button
                type="submit"
                className="admin-signin-btn"
                disabled={busy}
              >
                {busy ? (
                  <>
                    <span className="admin-btn-spinner" aria-hidden="true" />
                    <span>Signing in…</span>
                  </>
                ) : (
                  <>
                    <span>Sign In</span>
                    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <line x1="5" y1="12" x2="19" y2="12"/>
                      <polyline points="12 5 19 12 12 19"/>
                    </svg>
                  </>
                )}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
