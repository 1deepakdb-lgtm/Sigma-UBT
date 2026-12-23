'use client';

import React, { useState, useEffect } from 'react';
import { getAuthHeaders, performLogout } from '@/lib/clientAuth';

export function ProfileIcon({ size = 16, color = '#ffffff' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'inline-block', verticalAlign: 'middle', flexShrink: 0 }}>
      <circle cx="12" cy="8" r="4" fill={color} fillOpacity="0.22" />
      <path d="M5 20a7 7 0 0 1 14 0" />
    </svg>
  );
}

export function SunIcon({ size = 16, color = '#fbbf24' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'inline-block', verticalAlign: 'middle', flexShrink: 0 }}>
      <circle cx="12" cy="12" r="4.5" fill={color} fillOpacity="0.25" />
      <path d="M12 2.5v2M12 19.5v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2.5 12h2M19.5 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
    </svg>
  );
}

export function MoonIcon({ size = 16, color = '#93c5fd' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color} fillOpacity="0.25" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'inline-block', verticalAlign: 'middle', flexShrink: 0 }}>
      <path d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79z" />
    </svg>
  );
}

/**
 * Self-service Profile, Theme & Password Reset Button/Trigger + Modal for Institute & Student accounts.
 */
export default function ProfilePasswordButton({
  variant = 'header', // 'header' | 'drawer' | 'custom'
  onBeforeOpen = null,
  className = '',
  style = {},
  children = null,
  isDarkMode = false,
  onToggleTheme = null,
  onLogout = null
}) {
  const [open, setOpen] = useState(false);
  const [profile, setProfile] = useState(null);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [localDark, setLocalDark] = useState(isDarkMode);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState({ type: '', text: '' });

  useEffect(() => {
    setLocalDark(isDarkMode);
  }, [isDarkMode]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoadingProfile(true);
    setStatusMsg({ type: '', text: '' });
    try {
      const saved = localStorage.getItem('app_theme') === 'dark';
      setLocalDark(saved || isDarkMode);
    } catch (_) {}
    fetch('/api/auth/me', { headers: getAuthHeaders(), cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (active && data?.user) {
          setProfile(data.user);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingProfile(false);
      });
    return () => { active = false; };
  }, [open, isDarkMode]);

  const handleOpen = () => {
    if (onBeforeOpen) onBeforeOpen();
    setOpen(true);
  };

  const handleClose = () => {
    setOpen(false);
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setStatusMsg({ type: '', text: '' });
  };

  const handleThemeSwitch = () => {
    if (onToggleTheme) {
      onToggleTheme();
      setLocalDark((prev) => !prev);
      return;
    }
    const next = localDark ? 'light' : 'dark';
    setLocalDark(!localDark);
    try {
      localStorage.setItem('app_theme', next);
      if (typeof document !== 'undefined') {
        document.documentElement.setAttribute('data-theme', next);
      }
    } catch (_) {}
  };

  const handleLogoutClick = () => {
    handleClose();
    if (onLogout) {
      onLogout();
    } else {
      performLogout();
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatusMsg({ type: '', text: '' });

    if (!currentPassword || !newPassword || !confirmPassword) {
      setStatusMsg({ type: 'error', text: 'सबै पासवर्ड कोठाहरू भर्नुहोस्।' });
      return;
    }
    if (newPassword.length < 4) {
      setStatusMsg({ type: 'error', text: 'नयाँ पासवर्ड कम्तिमा ४ अक्षरको हुनुपर्छ।' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setStatusMsg({ type: 'error', text: 'नयाँ पासवर्ड र कन्फर्म पासवर्ड मिलेन।' });
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({ currentPassword, newPassword, confirmPassword })
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg({ type: 'error', text: data?.error || 'पासवर्ड परिवर्तन हुन सकेन।' });
      } else {
        setStatusMsg({ type: 'success', text: 'पासवर्ड सफलतापूर्वक परिवर्तन भयो!' });
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
      }
    } catch {
      setStatusMsg({ type: 'error', text: 'नेटवर्क समस्या भयो। कृपया पुन: प्रयास गर्नुहोस्।' });
    } finally {
      setSaving(false);
    }
  };

  let triggerBtn = null;
  if (variant === 'custom' && children) {
    triggerBtn = (
      <div
        role="button"
        tabIndex={0}
        onClick={handleOpen}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleOpen();
          }
        }}
        title="Click to open Profile, Theme & Password Settings"
        className={className}
        style={{ cursor: 'pointer', ...style }}
      >
        {children}
      </div>
    );
  } else if (variant === 'drawer') {
    triggerBtn = (
      <button
        type="button"
        onClick={handleOpen}
        style={{
          width: '100%',
          backgroundColor: 'rgba(59, 130, 246, 0.18)',
          color: '#ffffff',
          border: '1px solid rgba(96, 165, 250, 0.45)',
          padding: '11px 12px',
          borderRadius: '8px',
          fontWeight: 700,
          fontSize: '14px',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '8px',
          marginBottom: '8px',
          ...style
        }}
      >
        <ProfileIcon size={16} color="#ffffff" />
        <span>Profile & Settings</span>
      </button>
    );
  } else {
    triggerBtn = (
      <button
        type="button"
        className={className}
        onClick={handleOpen}
        title="Profile & Settings"
        style={{
          backgroundColor: 'rgba(255, 255, 255, 0.16)',
          color: '#ffffff',
          border: '1px solid rgba(255, 255, 255, 0.35)',
          padding: '6px 12px',
          borderRadius: '6px',
          cursor: 'pointer',
          fontWeight: 700,
          fontSize: '12.5px',
          minHeight: '34px',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '5px',
          whiteSpace: 'nowrap',
          flexShrink: 0,
          ...style
        }}
      >
        <ProfileIcon size={15} color="#ffffff" />
        <span>Profile</span>
      </button>
    );
  }

  return (
    <>
      {triggerBtn}
      {open && (
        <div
          onClick={handleClose}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.65)',
            backdropFilter: 'blur(3px)',
            zIndex: 2147483640,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px'
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '420px',
              maxHeight: '92vh',
              overflowY: 'auto',
              backgroundColor: localDark ? '#0f172a' : '#ffffff',
              color: localDark ? '#f8fafc' : '#0f172a',
              border: localDark ? '1px solid #1e293b' : 'none',
              borderRadius: '14px',
              boxShadow: '0 20px 50px rgba(15, 23, 42, 0.45)',
              fontFamily: 'inherit'
            }}
          >
            <div style={{
              background: 'linear-gradient(135deg, #003b73 0%, #1d4ed8 100%)',
              color: '#ffffff',
              padding: '15px 18px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 800, fontSize: '15.5px' }}>
                <ProfileIcon size={18} color="#ffffff" />
                <span>My Profile & Settings</span>
              </div>
              <button
                type="button"
                onClick={handleClose}
                style={{
                  background: 'rgba(255,255,255,0.2)',
                  border: 'none',
                  color: '#ffffff',
                  width: '28px',
                  height: '28px',
                  borderRadius: '50%',
                  cursor: 'pointer',
                  fontWeight: 800,
                  fontSize: '14px'
                }}
              >
                ✕
              </button>
            </div>

            <div style={{ padding: '16px 18px' }}>
              {/* Profile Details */}
              <div style={{
                backgroundColor: localDark ? '#1e293b' : '#f8fafc',
                border: localDark ? '1px solid #334155' : '1px solid #e2e8f0',
                borderRadius: '10px',
                padding: '11px 14px',
                marginBottom: '12px',
                fontSize: '13px',
                lineHeight: 1.6
              }}>
                {loadingProfile && !profile ? (
                  <div style={{ color: '#94a3b8' }}>Loading profile...</div>
                ) : (
                  <>
                    <div><strong>Name:</strong> {profile?.name || 'User'}</div>
                    <div><strong>Username:</strong> @{profile?.username || '-'}</div>
                    <div><strong>Account Type:</strong> {String(profile?.role || '').toUpperCase() || '-'}</div>
                    {profile?.institute?.name && (
                      <div><strong>Institute:</strong> {profile.institute.name}</div>
                    )}
                    {profile?.phone && (
                      <div><strong>Phone:</strong> {profile.phone}</div>
                    )}
                  </>
                )}
              </div>

              {/* Theme Switcher inside Profile */}
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                backgroundColor: localDark ? '#1e293b' : '#f8fafc',
                border: localDark ? '1px solid #334155' : '1px solid #e2e8f0',
                borderRadius: '10px',
                padding: '10px 14px',
                marginBottom: '14px'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontSize: '13px', fontWeight: 700 }}>
                  {localDark ? <MoonIcon size={16} color="#93c5fd" /> : <SunIcon size={16} color="#f59e0b" />}
                  <span>{localDark ? 'Dark Theme' : 'Light Theme'}</span>
                </div>
                <button
                  type="button"
                  onClick={handleThemeSwitch}
                  style={{
                    backgroundColor: localDark ? '#3b82f6' : '#0f172a',
                    color: '#ffffff',
                    border: 'none',
                    padding: '6px 12px',
                    borderRadius: '7px',
                    fontSize: '12px',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  {localDark ? 'Switch to Light' : 'Switch to Dark'}
                </button>
              </div>

              {/* Password Reset Form */}
              <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div style={{ fontWeight: 800, fontSize: '13.5px' }}>
                  Reset Login Password
                </div>

                <input
                  type={showPass ? 'text' : 'password'}
                  placeholder="Current Password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '9px 12px',
                    borderRadius: '8px',
                    border: '1.5px solid #cbd5e1',
                    fontSize: '13px',
                    boxSizing: 'border-box'
                  }}
                />

                <input
                  type={showPass ? 'text' : 'password'}
                  placeholder="New Password (min 4 chars)"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '9px 12px',
                    borderRadius: '8px',
                    border: '1.5px solid #cbd5e1',
                    fontSize: '13px',
                    boxSizing: 'border-box'
                  }}
                />

                <input
                  type={showPass ? 'text' : 'password'}
                  placeholder="Confirm New Password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '9px 12px',
                    borderRadius: '8px',
                    border: '1.5px solid #cbd5e1',
                    fontSize: '13px',
                    boxSizing: 'border-box'
                  }}
                />

                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12.5px', color: localDark ? '#cbd5e1' : '#475569', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={showPass}
                    onChange={(e) => setShowPass(e.target.checked)}
                  />
                  <span>Show passwords</span>
                </label>

                {statusMsg.text && (
                  <div style={{
                    padding: '9px 12px',
                    borderRadius: '8px',
                    fontSize: '12.5px',
                    fontWeight: 700,
                    backgroundColor: statusMsg.type === 'success' ? '#dcfce7' : '#fee2e2',
                    color: statusMsg.type === 'success' ? '#166534' : '#991b1b'
                  }}>
                    {statusMsg.text}
                  </div>
                )}

                <div style={{ display: 'flex', gap: '8px', marginTop: '2px' }}>
                  <button
                    type="submit"
                    disabled={saving}
                    style={{
                      flex: 2,
                      padding: '10px',
                      borderRadius: '8px',
                      border: 'none',
                      backgroundColor: saving ? '#93c5fd' : '#2563eb',
                      color: '#ffffff',
                      fontWeight: 800,
                      fontSize: '13.5px',
                      cursor: saving ? 'not-allowed' : 'pointer'
                    }}
                  >
                    {saving ? 'Updating...' : 'Update Password'}
                  </button>
                  <button
                    type="button"
                    onClick={handleLogoutClick}
                    style={{
                      flex: 1,
                      padding: '10px',
                      borderRadius: '8px',
                      border: 'none',
                      backgroundColor: '#ef4444',
                      color: '#ffffff',
                      fontWeight: 800,
                      fontSize: '13.5px',
                      cursor: 'pointer'
                    }}
                  >
                    Logout
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
