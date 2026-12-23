'use client';

import React, { useState, useEffect } from 'react';
import { getAuthHeaders } from '@/lib/clientAuth';

/**
 * Self-service Profile & Password Reset Button + Modal for Institute & Student accounts.
 */
export default function ProfilePasswordButton({
  variant = 'header', // 'header' | 'drawer'
  onBeforeOpen = null,
  className = '',
  style = {}
}) {
  const [open, setOpen] = useState(false);
  const [profile, setProfile] = useState(null);
  const [loadingProfile, setLoadingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState({ type: '', text: '' });

  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoadingProfile(true);
    setStatusMsg({ type: '', text: '' });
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
  }, [open]);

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

  const triggerBtn = variant === 'drawer' ? (
    <button
      type="button"
      className={className}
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
      <span>👤</span>
      <span>Profile & Password</span>
    </button>
  ) : (
    <button
      type="button"
      className={className}
      onClick={handleOpen}
      title="Profile & Reset Password"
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
      <span>👤</span>
      <span>Profile</span>
    </button>
  );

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
              backgroundColor: '#ffffff',
              color: '#0f172a',
              borderRadius: '14px',
              boxShadow: '0 20px 50px rgba(15, 23, 42, 0.35)',
              overflow: 'hidden',
              fontFamily: 'inherit'
            }}
          >
            <div style={{
              background: 'linear-gradient(135deg, #003b73 0%, #1d4ed8 100%)',
              color: '#ffffff',
              padding: '16px 20px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 800, fontSize: '16px' }}>
                <span>👤</span>
                <span>My Profile & Password Reset</span>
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

            <div style={{ padding: '18px 20px' }}>
              <div style={{
                backgroundColor: '#f8fafc',
                border: '1px solid #e2e8f0',
                borderRadius: '10px',
                padding: '12px 14px',
                marginBottom: '16px',
                fontSize: '13px',
                lineHeight: 1.6
              }}>
                {loadingProfile && !profile ? (
                  <div style={{ color: '#64748b' }}>Loading profile...</div>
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

              <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '11px' }}>
                <div style={{ fontWeight: 800, fontSize: '14px', color: '#1e293b' }}>
                  Reset Login Password
                </div>

                <input
                  type={showPass ? 'text' : 'password'}
                  placeholder="Current Password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: '8px',
                    border: '1.5px solid #cbd5e1',
                    fontSize: '13.5px',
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
                    padding: '10px 12px',
                    borderRadius: '8px',
                    border: '1.5px solid #cbd5e1',
                    fontSize: '13.5px',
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
                    padding: '10px 12px',
                    borderRadius: '8px',
                    border: '1.5px solid #cbd5e1',
                    fontSize: '13.5px',
                    boxSizing: 'border-box'
                  }}
                />

                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12.5px', color: '#475569', cursor: 'pointer' }}>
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

                <div style={{ display: 'flex', gap: '8px', marginTop: '4px' }}>
                  <button
                    type="button"
                    onClick={handleClose}
                    style={{
                      flex: 1,
                      padding: '10px',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      backgroundColor: '#f8fafc',
                      color: '#334155',
                      fontWeight: 700,
                      fontSize: '13.5px',
                      cursor: 'pointer'
                    }}
                  >
                    Close
                  </button>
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
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
