'use client';

import React, { useState, useEffect } from 'react';
import Navbar from '@/components/Navbar';
import { getAuthHeaders } from '@/lib/clientAuth';

/**
 * AdminSettings — Super Admin Account & Security Management
 *
 * Provides two panels:
 *  1. Profile Update — name, phone, username (all require current password)
 *  2. Password Change — old password + new password + confirm (API-backed, bcrypt)
 *
 * All changes go through /api/admin/superadmin (admin-only, JWT-guarded).
 * NO localStorage is used for any sensitive data.
 */
export default function AdminSettings() {
  // ── Current admin profile ────────────────────────────────────────────────
  const [profile, setProfile] = useState(null);
  const [loadingProfile, setLoadingProfile] = useState(true);

  // ── Profile form ─────────────────────────────────────────────────────────
  const [profileForm, setProfileForm] = useState({ newName: '', newPhone: '', newUsername: '', currentPassword: '' });
  const [profileMsg, setProfileMsg] = useState({ text: '', isError: false });
  const [savingProfile, setSavingProfile] = useState(false);

  // ── Password form ────────────────────────────────────────────────────────
  const [passForm, setPassForm] = useState({ currentPassword: '', newPassword: '', confirmNewPassword: '' });
  const [passMsg, setPassMsg] = useState({ text: '', isError: false });
  const [savingPass, setSavingPass] = useState(false);
  const [showCurrentPass, setShowCurrentPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);

  // ── Active tab ───────────────────────────────────────────────────────────
  const [activeTab, setActiveTab] = useState('profile');

  // ── Separate Email / OTP Sender Settings ─────────────────────────────────
  const [smtpForm, setSmtpForm] = useState({ smtpHost: 'smtp.gmail.com', smtpPort: '465', smtpUser: '', smtpPass: '', testTo: '' });
  const [smtpHasPass, setSmtpHasPass] = useState(false);
  const [smtpMsg, setSmtpMsg] = useState({ text: '', isError: false });
  const [savingSmtp, setSavingSmtp] = useState(false);
  const [showSmtpPass, setShowSmtpPass] = useState(false);

  const loadSmtpSettings = async () => {
    try {
      const res = await fetch('/api/admin/smtp-settings', { headers: getAuthHeaders(), cache: 'no-store' });
      if (res.ok) {
        const d = await res.json();
        setSmtpForm(prev => ({
          ...prev,
          smtpHost: d.smtpHost || 'smtp.gmail.com',
          smtpPort: String(d.smtpPort || 465),
          smtpUser: d.smtpUser || '',
          testTo: prev.testTo || d.smtpUser || ''
        }));
        setSmtpHasPass(Boolean(d.hasPassword));
      }
    } catch (_) {}
  };

  const handleSaveSmtp = async (e, sendTest = false) => {
    if (e) e.preventDefault();
    setSmtpMsg({ text: '', isError: false });
    setSavingSmtp(true);
    try {
      const res = await fetch('/api/admin/smtp-settings', {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          smtpHost: smtpForm.smtpHost.trim(),
          smtpPort: Number(smtpForm.smtpPort) || 465,
          smtpUser: smtpForm.smtpUser.trim(),
          smtpPass: smtpForm.smtpPass.trim(),
          testTo: sendTest ? (smtpForm.testTo.trim() || smtpForm.smtpUser.trim()) : ''
        })
      });
      const data = await res.json();
      if (!res.ok) {
        setSmtpMsg({ text: data.error || 'Failed to save email settings.', isError: true });
      } else {
        setSmtpMsg({ text: data.message || 'Email settings saved!', isError: false });
        setSmtpHasPass(true);
        setSmtpForm(prev => ({ ...prev, smtpPass: '' }));
      }
    } catch (err) {
      setSmtpMsg({ text: 'Network error while saving email settings.', isError: true });
    } finally {
      setSavingSmtp(false);
    }
  };

  // ── Git & cPanel Sync state ──────────────────────────────────────────────
  const [gitSyncing, setGitSyncing] = useState(false);
  const [gitLogs, setGitLogs] = useState([]);
  const [latestCommit, setLatestCommit] = useState('');
  const [gitError, setGitError] = useState('');

  // ── Institute Delete Management (Super Admin Settings Only) ──────────────
  const [institutes, setInstitutes] = useState([]);
  const [loadingInstitutes, setLoadingInstitutes] = useState(false);
  const [deletingInstId, setDeletingInstId] = useState(null);
  const [instMsg, setInstMsg] = useState({ text: '', isError: false });

  const loadInstitutesList = async () => {
    setLoadingInstitutes(true);
    try {
      const res = await fetch('/api/admin/institutes');
      if (res.ok) {
        const data = await res.json();
        const real = (data.institutes || []).filter(
          (i) => i && !String(i.id || '').startsWith('examjk-open') && !String(i.username || '').startsWith('examjk-open')
        );
        setInstitutes(real);
      }
    } catch (e) {
      console.error('Failed to load institutes in settings:', e);
    } finally {
      setLoadingInstitutes(false);
    }
  };

  // ── UBT Exam Sets Delete Management (Super Admin Settings Danger Zone Only) ──
  const [examSets, setExamSets] = useState([]);
  const [loadingExamSets, setLoadingExamSets] = useState(false);
  const [deletingSetKey, setDeletingSetKey] = useState(null);
  const [examSetMsg, setExamSetMsg] = useState({ text: '', isError: false });
  const [examSearch, setExamSearch] = useState('');
  const [examTypeFilter, setExamTypeFilter] = useState('All');

  const loadExamSetsList = async () => {
    setLoadingExamSets(true);
    try {
      const res = await fetch('/api/admin/packages?all=true&superadmin=true', {
        headers: getAuthHeaders(),
        cache: 'no-store',
      });
      if (res.ok) {
        const data = await res.json();
        const serverSets = Array.isArray(data.sets) ? data.sets : [];
        const deletedUpper = new Set(
          (Array.isArray(data.deletedSetNames) ? data.deletedSetNames : []).map((n) => String(n || '').trim().toUpperCase())
        );
        try {
          const localDeleted = JSON.parse(localStorage.getItem('deletedExamSets') || '[]');
          if (Array.isArray(localDeleted)) {
            localDeleted.forEach((n) => deletedUpper.add(String(n || '').trim().toUpperCase()));
          }
          localStorage.setItem('deletedExamSets', JSON.stringify(Array.from(deletedUpper)));
        } catch (e) {}
        setExamSets(serverSets);
      }
    } catch (e) {
      console.error('Failed to load exam sets in settings:', e);
    } finally {
      setLoadingExamSets(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'institutes') {
      loadInstitutesList();
    } else if (activeTab === 'ubtDanger') {
      loadExamSetsList();
    }
  }, [activeTab]);

  const handleDeleteExamSet = async (setObj) => {
    const label = setObj.name || setObj.id;
    const confirmed = window.confirm(
      `⚠️ DANGER ZONE — PERMANENTLY DELETE EXAM SET\n\nAre you sure you want to permanently delete:\n\n"${label}" (${setObj.packageName || setObj.setType || 'UBT'})\n\nThis will permanently delete this exam set, all its questions, student exam sessions, and exam results from the database. This action CANNOT be undone.`
    );
    if (!confirmed) return;

    const doubleCheck = window.confirm(
      `🔴 FINAL CONFIRMATION\n\nConfirm permanent deletion of UBT Exam "${label}".\n\nIt will be permanently deleted from database and exam lists.`
    );
    if (!doubleCheck) return;

    const rowKey = setObj.id || setObj.name;
    setDeletingSetKey(rowKey);
    setExamSetMsg({ text: '', isError: false });
    try {
      const res = await fetch('/api/admin/packages', {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          action: 'delete_set',
          setId: setObj.id,
          setName: setObj.name,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setExamSetMsg({ text: '❌ Failed to delete: ' + (data.error || 'Unknown error'), isError: true });
      } else {
        const upperName = String(setObj.name || '').trim().toUpperCase();
        try {
          const prevSets = JSON.parse(localStorage.getItem('examSets') || '[]');
          if (Array.isArray(prevSets)) {
            const nextSets = prevSets.filter(
              (s) => s.id !== setObj.id && String(s.name || '').trim().toUpperCase() !== upperName
            );
            localStorage.setItem('examSets', JSON.stringify(nextSets));
          }
          const prevQs = JSON.parse(localStorage.getItem('questionBank') || '[]');
          if (Array.isArray(prevQs)) {
            const nextQs = prevQs.filter(
              (q) => q.setId !== setObj.id && String(q.set || '').trim().toUpperCase() !== upperName
            );
            localStorage.setItem('questionBank', JSON.stringify(nextQs));
          }
          const prevDeleted = JSON.parse(localStorage.getItem('deletedExamSets') || '[]');
          const nextDeleted = Array.from(new Set([...(Array.isArray(prevDeleted) ? prevDeleted : []), upperName].filter(Boolean)));
          localStorage.setItem('deletedExamSets', JSON.stringify(nextDeleted));
        } catch (e) {}

        setExamSetMsg({ text: `✅ Exam set "${label}" and all its data have been permanently deleted.`, isError: false });
        setExamSets((prev) => prev.filter((s) => s.id !== setObj.id && String(s.name || '').trim().toUpperCase() !== upperName));
        await loadExamSetsList();
      }
    } catch (err) {
      console.error('Delete exam set failed:', err);
      setExamSetMsg({ text: '❌ Delete failed. Please try again.', isError: true });
    } finally {
      setDeletingSetKey(null);
    }
  };

  const handleDeleteInstitute = async (inst) => {
    const confirmed = window.confirm(
      `⚠️ DELETE INSTITUTE\n\nAre you sure you want to permanently delete:\n\n"${inst.name}" (@${inst.username})\n\nThis will remove ALL students, exam results, and data for this institute. This action CANNOT be undone.`
    );
    if (!confirmed) return;

    const doubleCheck = window.confirm(
      `🔴 FINAL CONFIRMATION\n\nConfirm permanent deletion of "${inst.name}".\n\nAll ${inst.studentCount || 0} student(s) and their data will be deleted.`
    );
    if (!doubleCheck) return;

    setDeletingInstId(inst.id);
    setInstMsg({ text: '', isError: false });
    try {
      const res = await fetch(`/api/admin/institutes?id=${encodeURIComponent(inst.id)}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) {
        setInstMsg({ text: '❌ Failed to delete: ' + (data.error || 'Unknown error'), isError: true });
      } else {
        setInstMsg({ text: `✅ Institute "${inst.name}" has been permanently deleted.`, isError: false });
        setInstitutes((prev) => prev.filter((i) => i.id !== inst.id));
        await loadInstitutesList();
      }
    } catch (err) {
      console.error('Delete institute failed:', err);
      setInstMsg({ text: '❌ Delete failed. Please try again.', isError: true });
    } finally {
      setDeletingInstId(null);
    }
  };

  // Load current admin profile on mount
  useEffect(() => {
    async function loadProfile() {
      try {
        const res = await fetch('/api/admin/superadmin');
        if (res.ok) {
          const data = await res.json();
          setProfile(data.user);
          setProfileForm((f) => ({
            ...f,
            newName: data.user.name || '',
            newPhone: data.user.phone || '',
            newUsername: data.user.username || '',
          }));
        }
      } catch (e) {
        console.error('Failed to load profile:', e);
      } finally {
        setLoadingProfile(false);
      }
    }
    loadProfile();
  }, []);

  // ── Profile update handler ───────────────────────────────────────────────
  const handleProfileSave = async (e) => {
    e.preventDefault();
    setProfileMsg({ text: '', isError: false });

    if (!profileForm.currentPassword) {
      setProfileMsg({ text: 'Current password is required to save changes.', isError: true });
      return;
    }

    setSavingProfile(true);
    try {
      const res = await fetch('/api/admin/superadmin', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentPassword: profileForm.currentPassword,
          newName: profileForm.newName,
          newPhone: profileForm.newPhone,
          newUsername: profileForm.newUsername,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setProfileMsg({ text: data.error || 'Update failed.', isError: true });
      } else {
        setProfile(data.user);
        setProfileMsg({ text: '✅ Profile updated successfully!', isError: false });
        setProfileForm((f) => ({ ...f, currentPassword: '' }));
      }
    } catch (err) {
      setProfileMsg({ text: 'Network error. Please try again.', isError: true });
    } finally {
      setSavingProfile(false);
    }
  };

  // ── Password change handler ──────────────────────────────────────────────
  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setPassMsg({ text: '', isError: false });

    if (!passForm.currentPassword || !passForm.newPassword || !passForm.confirmNewPassword) {
      setPassMsg({ text: 'All password fields are required.', isError: true });
      return;
    }
    if (passForm.newPassword.length < 8) {
      setPassMsg({ text: 'New password must be at least 8 characters long.', isError: true });
      return;
    }
    if (passForm.newPassword !== passForm.confirmNewPassword) {
      setPassMsg({ text: 'New passwords do not match.', isError: true });
      return;
    }

    setSavingPass(true);
    try {
      const res = await fetch('/api/admin/superadmin', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentPassword: passForm.currentPassword,
          newPassword: passForm.newPassword,
          confirmNewPassword: passForm.confirmNewPassword,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setPassMsg({ text: data.error || 'Password change failed.', isError: true });
      } else {
        setPassMsg({ text: '🔐 Password changed successfully! Your session has been refreshed.', isError: false });
        setPassForm({ currentPassword: '', newPassword: '', confirmNewPassword: '' });
      }
    } catch (err) {
      setPassMsg({ text: 'Network error. Please try again.', isError: true });
    } finally {
      setSavingPass(false);
    }
  };

  // ── Git & cPanel Sync handler ────────────────────────────────────────────
  const handleGitSync = async () => {
    setGitSyncing(true);
    setGitError('');
    try {
      const res = await fetch('/api/webhook/deploy?format=json');
      const data = await res.json();
      if (data.success) {
        setGitLogs(data.logs || []);
        setLatestCommit(data.latestCommit || '');
      } else {
        setGitError(data.error || 'Deployment failed');
      }
    } catch (err) {
      setGitError(err.message || 'Network error triggering deployment');
    } finally {
      setGitSyncing(false);
    }
  };

  // ─── Styles ──────────────────────────────────────────────────────────────
  const s = {
    page: {
      minHeight: '100vh',
      backgroundColor: '#f1f5f9',
      fontFamily: "'Inter', 'Segoe UI', Arial, sans-serif",
    },
    content: {
      maxWidth: '820px',
      margin: '0 auto',
      padding: '32px 20px',
    },
    heading: { fontSize: '22px', fontWeight: '700', color: '#0f172a', marginBottom: '6px' },
    sub: { fontSize: '14px', color: '#64748b', marginBottom: '24px' },
    tabs: { display: 'flex', gap: '8px', marginBottom: '24px', flexWrap: 'wrap' },
    tab: (active) => ({
      padding: '8px 13px',
      borderRadius: '8px',
      border: 'none',
      cursor: 'pointer',
      fontWeight: '600',
      fontSize: '13px',
      backgroundColor: active ? '#2563eb' : '#e2e8f0',
      color: active ? '#fff' : '#475569',
      transition: 'all 0.15s',
    }),
    card: {
      backgroundColor: '#fff',
      borderRadius: '12px',
      boxShadow: '0 1px 4px rgba(0,0,0,0.08)',
      border: '1px solid #e2e8f0',
      padding: '28px',
    },
    cardTitle: { fontSize: '17px', fontWeight: '700', color: '#1e293b', marginTop: 0, marginBottom: '20px' },
    label: { display: 'block', fontSize: '13px', fontWeight: '600', color: '#475569', marginBottom: '6px' },
    input: {
      width: '100%',
      padding: '11px 14px',
      border: '1px solid #cbd5e1',
      borderRadius: '8px',
      fontSize: '14px',
      backgroundColor: '#f8fafc',
      color: '#1e293b',
      boxSizing: 'border-box',
      outline: 'none',
    },
    passWrap: { position: 'relative' },
    eyeBtn: {
      position: 'absolute',
      right: '12px',
      top: '50%',
      transform: 'translateY(-50%)',
      background: 'none',
      border: 'none',
      cursor: 'pointer',
      fontSize: '16px',
      color: '#94a3b8',
    },
    formGroup: { marginBottom: '18px' },
    btn: (disabled) => ({
      width: '100%',
      padding: '12px',
      backgroundColor: disabled ? '#94a3b8' : '#2563eb',
      color: '#fff',
      border: 'none',
      borderRadius: '8px',
      fontWeight: '700',
      fontSize: '15px',
      cursor: disabled ? 'not-allowed' : 'pointer',
      marginTop: '6px',
      transition: 'background 0.15s',
    }),
    alert: (isError) => ({
      padding: '12px 16px',
      borderRadius: '8px',
      fontSize: '14px',
      marginBottom: '18px',
      backgroundColor: isError ? '#fef2f2' : '#f0fdf4',
      color: isError ? '#b91c1c' : '#166534',
      border: `1px solid ${isError ? '#fecaca' : '#bbf7d0'}`,
    }),
    profileBadge: {
      display: 'flex',
      alignItems: 'center',
      gap: '14px',
      backgroundColor: '#f8fafc',
      border: '1px solid #e2e8f0',
      borderRadius: '10px',
      padding: '14px 18px',
      marginBottom: '24px',
    },
    avatar: {
      width: '44px',
      height: '44px',
      borderRadius: '50%',
      backgroundColor: '#2563eb',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      color: '#fff',
      fontWeight: '700',
      fontSize: '18px',
      flexShrink: 0,
    },
    profileName: { fontWeight: '700', color: '#0f172a', fontSize: '15px' },
    profileRole: { color: '#64748b', fontSize: '13px', marginTop: '2px' },
    divider: { height: '1px', backgroundColor: '#e2e8f0', margin: '20px 0' },
    hint: { fontSize: '12px', color: '#94a3b8', marginTop: '4px' },
    strengthBar: (pct, color) => ({
      height: '4px',
      width: `${pct}%`,
      backgroundColor: color,
      borderRadius: '4px',
      transition: 'width 0.3s, background 0.3s',
    }),
    strengthWrap: { backgroundColor: '#e2e8f0', borderRadius: '4px', height: '4px', marginTop: '8px' },
    securityNote: {
      backgroundColor: '#eff6ff',
      border: '1px solid #bfdbfe',
      borderRadius: '8px',
      padding: '12px 14px',
      fontSize: '13px',
      color: '#1d4ed8',
      marginBottom: '20px',
    },
  };

  // Password strength meter
  const getStrength = (pw) => {
    if (!pw) return { pct: 0, color: '#e2e8f0', label: '' };
    let score = 0;
    if (pw.length >= 8) score++;
    if (pw.length >= 12) score++;
    if (/[A-Z]/.test(pw)) score++;
    if (/[0-9]/.test(pw)) score++;
    if (/[^A-Za-z0-9]/.test(pw)) score++;
    const labels = ['', 'Very Weak', 'Weak', 'Fair', 'Strong', 'Very Strong'];
    const colors = ['#e2e8f0', '#ef4444', '#f97316', '#eab308', '#22c55e', '#16a34a'];
    return { pct: (score / 5) * 100, color: colors[score], label: labels[score] };
  };

  const strength = getStrength(passForm.newPassword);

  return (
    <div style={s.page}>
      <Navbar role="admin" />
      <div style={s.content}>
        <h2 style={s.heading}>🔒 Security & Account Settings</h2>
        <p style={s.sub}>Manage super-admin credentials. All changes require current password verification.</p>

        {/* Profile badge */}
        {!loadingProfile && profile && (
          <div style={s.profileBadge}>
            <div style={s.avatar}>{(profile.name || 'A')[0].toUpperCase()}</div>
            <div>
              <div style={s.profileName}>{profile.name}</div>
              <div style={s.profileRole}>@{profile.username} · Super Administrator</div>
            </div>
          </div>
        )}

        {/* Tab navigation */}
        <div style={s.tabs}>
          <button style={s.tab(activeTab === 'profile')} onClick={() => setActiveTab('profile')}>
            👤 Profile
          </button>
          <button style={s.tab(activeTab === 'password')} onClick={() => setActiveTab('password')}>
            🔑 Change Password
          </button>
          <button style={s.tab(activeTab === 'git')} onClick={() => setActiveTab('git')}>
            🚀 Git & cPanel Sync
          </button>
          <button style={s.tab(activeTab === 'email')} onClick={() => { setActiveTab('email'); loadSmtpSettings(); }}>
            📧 Email / OTP
          </button>
          <button style={s.tab(activeTab === 'institutes')} onClick={() => setActiveTab('institutes')}>
            🗑️ Delete Institutes
          </button>
          <button
            style={{
              ...s.tab(activeTab === 'ubtDanger'),
              backgroundColor: activeTab === 'ubtDanger' ? '#dc2626' : '#fee2e2',
              color: activeTab === 'ubtDanger' ? '#ffffff' : '#991b1b',
            }}
            onClick={() => setActiveTab('ubtDanger')}
          >
            🗑️ Delete UBT
          </button>
        </div>

        {/* ── Email / OTP Sender Tab ──────────────────────────────────────── */}
        {activeTab === 'email' && (
          <div style={s.card}>
            <h3 style={s.cardTitle}>📧 Separate Sender Email &amp; Password (For OTP &amp; Sign Up)</h3>
            <div style={s.securityNote}>
              Use a separate Gmail (with 16-letter Google App Password) or cPanel Email (e.g. <code>mail.examjk.com</code>) to send Sign Up and Forgot Password verification codes.
            </div>
            {smtpMsg.text && (
              <div style={s.alert(smtpMsg.isError)}>{smtpMsg.text}</div>
            )}
            <form onSubmit={(e) => handleSaveSmtp(e, false)} autoComplete="off">
              <div style={s.formGroup}>
                <label style={s.label}>SMTP Host</label>
                <input
                  style={s.input}
                  type="text"
                  value={smtpForm.smtpHost}
                  onChange={(e) => setSmtpForm({ ...smtpForm, smtpHost: e.target.value })}
                  placeholder="smtp.gmail.com or mail.examjk.com"
                  required
                />
              </div>
              <div style={s.formGroup}>
                <label style={s.label}>SMTP Port (TLS)</label>
                <input
                  style={s.input}
                  type="number"
                  value={smtpForm.smtpPort}
                  onChange={(e) => setSmtpForm({ ...smtpForm, smtpPort: e.target.value })}
                  placeholder="465"
                  required
                />
              </div>
              <div style={s.formGroup}>
                <label style={s.label}>Sender Email Address</label>
                <input
                  style={s.input}
                  type="email"
                  value={smtpForm.smtpUser}
                  onChange={(e) => setSmtpForm({ ...smtpForm, smtpUser: e.target.value })}
                  placeholder="e.g. yourapp@gmail.com or noreply@examjk.com"
                  required
                />
              </div>
              <div style={s.formGroup}>
                <label style={s.label}>
                  Email / Google App Password {smtpHasPass ? '(Saved — leave blank to keep current)' : '*'}
                </label>
                <div style={s.passWrap}>
                  <input
                    style={s.input}
                    type={showSmtpPass ? 'text' : 'password'}
                    value={smtpForm.smtpPass}
                    onChange={(e) => setSmtpForm({ ...smtpForm, smtpPass: e.target.value })}
                    placeholder={smtpHasPass ? 'Enter new password to change' : '16-letter Google App Password or email password'}
                  />
                  <button type="button" style={s.eyeBtn} onClick={() => setShowSmtpPass(v => !v)}>
                    {showSmtpPass ? '🙈' : '👁️'}
                  </button>
                </div>
              </div>
              <div style={s.formGroup}>
                <label style={s.label}>Test Recipient Email (Optional)</label>
                <input
                  style={s.input}
                  type="email"
                  value={smtpForm.testTo}
                  onChange={(e) => setSmtpForm({ ...smtpForm, testTo: e.target.value })}
                  placeholder="Enter email to receive a test code"
                />
              </div>
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                <button type="submit" style={{ ...s.btn(savingSmtp), flex: 1 }} disabled={savingSmtp}>
                  {savingSmtp ? 'Saving...' : 'Save Email Settings'}
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveSmtp(null, true)}
                  style={{ ...s.btn(savingSmtp), flex: 1, backgroundColor: '#059669' }}
                  disabled={savingSmtp}
                >
                  {savingSmtp ? 'Testing...' : 'Save & Send Test Email'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ── Profile Tab ─────────────────────────────────────────────────── */}
        {activeTab === 'profile' && (
          <div style={s.card}>
            <h3 style={s.cardTitle}>Update Profile Information</h3>

            <div style={s.securityNote}>
              🛡️ Current password is required to save any profile changes.
            </div>

            {profileMsg.text && (
              <div style={s.alert(profileMsg.isError)}>{profileMsg.text}</div>
            )}

            <form onSubmit={handleProfileSave} autoComplete="off">
              <div style={s.formGroup}>
                <label style={s.label}>Display Name</label>
                <input
                  id="admin-name"
                  style={s.input}
                  type="text"
                  value={profileForm.newName}
                  onChange={(e) => setProfileForm({ ...profileForm, newName: e.target.value })}
                  placeholder="Full name"
                  autoComplete="off"
                />
              </div>

              <div style={s.formGroup}>
                <label style={s.label}>Phone Number</label>
                <input
                  id="admin-phone"
                  style={s.input}
                  type="tel"
                  value={profileForm.newPhone}
                  onChange={(e) => setProfileForm({ ...profileForm, newPhone: e.target.value })}
                  placeholder="Phone (optional)"
                  autoComplete="off"
                />
              </div>

              <div style={s.formGroup}>
                <label style={s.label}>Login Username</label>
                <input
                  id="admin-username"
                  style={s.input}
                  type="text"
                  value={profileForm.newUsername}
                  onChange={(e) => setProfileForm({ ...profileForm, newUsername: e.target.value })}
                  placeholder="Login username"
                  autoComplete="off"
                />
                <div style={s.hint}>Changing username will require you to log in with the new username next time.</div>
              </div>

              <div style={s.divider} />

              <div style={s.formGroup}>
                <label style={s.label}>🔐 Current Password (required)</label>
                <div style={s.passWrap}>
                  <input
                    id="admin-current-pass-profile"
                    style={{ ...s.input, paddingRight: '44px' }}
                    type={showCurrentPass ? 'text' : 'password'}
                    value={profileForm.currentPassword}
                    onChange={(e) => setProfileForm({ ...profileForm, currentPassword: e.target.value })}
                    placeholder="Enter your current password"
                    autoComplete="current-password"
                    required
                  />
                  <button
                    type="button"
                    style={s.eyeBtn}
                    onClick={() => setShowCurrentPass((v) => !v)}
                    tabIndex={-1}
                  >
                    {showCurrentPass ? '🙈' : '👁️'}
                  </button>
                </div>
              </div>

              <button id="save-profile-btn" type="submit" style={s.btn(savingProfile)} disabled={savingProfile}>
                {savingProfile ? 'Saving...' : '💾 Save Profile Changes'}
              </button>
            </form>
          </div>
        )}

        {/* ── Password Tab ─────────────────────────────────────────────────── */}
        {activeTab === 'password' && (
          <div style={s.card}>
            <h3 style={s.cardTitle}>Change Password</h3>

            <div style={s.securityNote}>
              🛡️ Passwords are hashed with bcrypt. Never stored in plain text. Changing password refreshes your session automatically.
            </div>

            {passMsg.text && (
              <div style={s.alert(passMsg.isError)}>{passMsg.text}</div>
            )}

            <form onSubmit={handlePasswordChange} autoComplete="off">
              <div style={s.formGroup}>
                <label style={s.label}>Current Password</label>
                <div style={s.passWrap}>
                  <input
                    id="admin-current-password"
                    style={{ ...s.input, paddingRight: '44px' }}
                    type={showCurrentPass ? 'text' : 'password'}
                    value={passForm.currentPassword}
                    onChange={(e) => setPassForm({ ...passForm, currentPassword: e.target.value })}
                    placeholder="Your current password"
                    autoComplete="current-password"
                    required
                  />
                  <button type="button" style={s.eyeBtn} onClick={() => setShowCurrentPass((v) => !v)} tabIndex={-1}>
                    {showCurrentPass ? '🙈' : '👁️'}
                  </button>
                </div>
              </div>

              <div style={s.formGroup}>
                <label style={s.label}>New Password</label>
                <div style={s.passWrap}>
                  <input
                    id="admin-new-password"
                    style={{ ...s.input, paddingRight: '44px' }}
                    type={showNewPass ? 'text' : 'password'}
                    value={passForm.newPassword}
                    onChange={(e) => setPassForm({ ...passForm, newPassword: e.target.value })}
                    placeholder="Minimum 8 characters"
                    autoComplete="new-password"
                    required
                    minLength={8}
                  />
                  <button type="button" style={s.eyeBtn} onClick={() => setShowNewPass((v) => !v)} tabIndex={-1}>
                    {showNewPass ? '🙈' : '👁️'}
                  </button>
                </div>
                {passForm.newPassword && (
                  <>
                    <div style={s.strengthWrap}>
                      <div style={s.strengthBar(strength.pct, strength.color)} />
                    </div>
                    <div style={{ ...s.hint, color: strength.color }}>
                      {strength.label}
                    </div>
                  </>
                )}
              </div>

              <div style={s.formGroup}>
                <label style={s.label}>Confirm New Password</label>
                <div style={s.passWrap}>
                  <input
                    id="admin-confirm-password"
                    style={{
                      ...s.input,
                      paddingRight: '44px',
                      border: passForm.confirmNewPassword && passForm.newPassword !== passForm.confirmNewPassword
                        ? '1.5px solid #ef4444'
                        : '1px solid #cbd5e1',
                    }}
                    type={showConfirmPass ? 'text' : 'password'}
                    value={passForm.confirmNewPassword}
                    onChange={(e) => setPassForm({ ...passForm, confirmNewPassword: e.target.value })}
                    placeholder="Repeat new password"
                    autoComplete="new-password"
                    required
                  />
                  <button type="button" style={s.eyeBtn} onClick={() => setShowConfirmPass((v) => !v)} tabIndex={-1}>
                    {showConfirmPass ? '🙈' : '👁️'}
                  </button>
                </div>
                {passForm.confirmNewPassword && passForm.newPassword !== passForm.confirmNewPassword && (
                  <div style={{ ...s.hint, color: '#ef4444' }}>Passwords do not match</div>
                )}
              </div>

              <button id="change-password-btn" type="submit" style={s.btn(savingPass)} disabled={savingPass}>
                {savingPass ? 'Updating...' : '🔐 Change Password'}
              </button>
            </form>
          </div>
        )}

        {/* ── Git & cPanel Live Sync Tab ────────────────────────────────── */}
        {activeTab === 'git' && (
          <div style={s.card}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={{ ...s.cardTitle, margin: 0 }}>🚀 Git to cPanel Real-Time Sync</h3>
              <span style={{ fontSize: '12px', background: '#e0e7ff', color: '#4338ca', padding: '4px 10px', borderRadius: '12px', fontWeight: '600' }}>
                Production
              </span>
            </div>

            <p style={{ fontSize: '13.5px', color: '#64748b', marginBottom: '20px', lineHeight: '1.6' }}>
              Pull the latest code and pre-compiled Next.js production builds directly from GitHub into cPanel and automatically reload Phusion Passenger in real time.
            </p>

            {gitError && (
              <div style={s.alert(true)}>⚠️ {gitError}</div>
            )}

            <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginBottom: '24px' }}>
              <button
                type="button"
                onClick={handleGitSync}
                disabled={gitSyncing}
                style={{
                  padding: '11px 22px',
                  borderRadius: '8px',
                  border: 'none',
                  background: gitSyncing ? '#94a3b8' : 'linear-gradient(135deg, #2563eb, #1d4ed8)',
                  color: '#ffffff',
                  fontWeight: '600',
                  fontSize: '14px',
                  cursor: gitSyncing ? 'not-allowed' : 'pointer',
                  boxShadow: '0 4px 12px rgba(37,99,235,0.25)',
                  transition: 'all 0.2s',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                {gitSyncing ? '🔄 Syncing Git to cPanel...' : '⚡ Pull Latest from Git & Restart'}
              </button>

              <a
                href="/api/webhook/deploy?key=examjk_deploy_2026"
                target="_blank"
                rel="noreferrer"
                style={{
                  padding: '11px 18px',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  background: '#ffffff',
                  color: '#334155',
                  fontWeight: '600',
                  fontSize: '13px',
                  textDecoration: 'none',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                🖥️ Open Live Terminal Output
              </a>
            </div>

            {latestCommit && (
              <div style={{ background: '#ecfdf5', border: '1px solid #a7f3d0', borderRadius: '8px', padding: '12px 16px', marginBottom: '16px', fontSize: '13px', color: '#065f46' }}>
                <strong>Active Deployed Commit:</strong> {latestCommit}
              </div>
            )}

            {gitLogs.length > 0 && (
              <div style={{ marginBottom: '24px' }}>
                <div style={{ fontSize: '12px', fontWeight: '700', textTransform: 'uppercase', color: '#64748b', marginBottom: '8px', letterSpacing: '0.5px' }}>
                  Real-Time Execution Logs:
                </div>
                <div style={{
                  background: '#030712',
                  color: '#34d399',
                  borderRadius: '8px',
                  padding: '16px',
                  fontFamily: 'SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                  fontSize: '12.5px',
                  lineHeight: '1.6',
                  maxHeight: '320px',
                  overflowY: 'auto',
                  border: '1px solid #1f2937'
                }}>
                  {gitLogs.map((log, i) => (
                    <div key={i} style={{ margin: '3px 0' }}>{log}</div>
                  ))}
                </div>
              </div>
            )}

            <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '16px', fontSize: '13px', color: '#475569' }}>
              <div style={{ fontWeight: '600', color: '#1e293b', marginBottom: '8px' }}>
                🔗 Auto-Deploy via GitHub Webhook:
              </div>
              <div style={{ marginBottom: '6px' }}>
                In your GitHub repo (<code>1deepakdb-lgtm/sigma-ubt</code>) &rarr; Settings &rarr; Webhooks:
              </div>
              <div style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '6px', padding: '8px 12px', fontFamily: 'monospace', fontSize: '12px', wordBreak: 'break-all' }}>
                https://examjk.com/api/webhook/deploy?key=examjk_deploy_2026
              </div>
              <div style={{ marginTop: '8px', fontSize: '12px', color: '#64748b' }}>
                Content type: <code>application/json</code> | Trigger: <code>Just the push event</code>
              </div>
            </div>
          </div>
        )}

        {/* ── Delete Institutes Tab (Super Admin Settings Only) ────────── */}
        {activeTab === 'institutes' && (
          <div style={s.card}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '10px' }}>
              <h3 style={{ ...s.cardTitle, margin: 0 }}>🗑️ Delete Registered Institutes</h3>
              <button
                type="button"
                onClick={loadInstitutesList}
                disabled={loadingInstitutes}
                style={{
                  padding: '6px 12px',
                  borderRadius: '6px',
                  border: '1px solid #cbd5e1',
                  background: '#ffffff',
                  color: '#334155',
                  fontSize: '12px',
                  fontWeight: '600',
                  cursor: loadingInstitutes ? 'wait' : 'pointer',
                }}
              >
                {loadingInstitutes ? 'Loading...' : '🔄 Refresh'}
              </button>
            </div>

            <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '8px', padding: '12px 14px', fontSize: '13px', color: '#991b1b', marginBottom: '18px' }}>
              ⚠️ <strong>Danger Zone:</strong> Deleting an institute permanently removes the institute login, all its enrolled students, and their exam records.
            </div>

            {instMsg.text && (
              <div style={s.alert(instMsg.isError)}>{instMsg.text}</div>
            )}

            {loadingInstitutes && institutes.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '24px', color: '#64748b', fontSize: '14px' }}>
                Loading institutes...
              </div>
            ) : institutes.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '24px', color: '#64748b', fontSize: '14px', background: '#f8fafc', borderRadius: '8px', border: '1px dashed #cbd5e1' }}>
                No registered institutes found.
              </div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13.5px' }}>
                  <thead>
                    <tr style={{ backgroundColor: '#f8fafc', borderBottom: '2px solid #e2e8f0', textAlign: 'left', color: '#475569' }}>
                      <th style={{ padding: '10px 12px' }}>Institute Name</th>
                      <th style={{ padding: '10px 12px' }}>Username</th>
                      <th style={{ padding: '10px 12px' }}>Package</th>
                      <th style={{ padding: '10px 12px', textAlign: 'center' }}>Students</th>
                      <th style={{ padding: '10px 12px' }}>Status</th>
                      <th style={{ padding: '10px 12px', textAlign: 'right' }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {institutes.map((inst) => (
                      <tr key={inst.id} style={{ borderBottom: '1px solid #e2e8f0' }}>
                        <td style={{ padding: '12px', fontWeight: '700', color: '#0f172a' }}>{inst.name}</td>
                        <td style={{ padding: '12px', color: '#475569' }}>@{inst.username}</td>
                        <td style={{ padding: '12px', color: '#2563eb', fontWeight: '600', fontSize: '12.5px' }}>{inst.examPackage || 'Full Set UBT'}</td>
                        <td style={{ padding: '12px', textAlign: 'center', fontWeight: '700', color: '#334155' }}>{inst.studentCount || 0}</td>
                        <td style={{ padding: '12px' }}>
                          <span style={{
                            backgroundColor: inst.status === 'Active' ? '#dcfce7' : '#fee2e2',
                            color: inst.status === 'Active' ? '#166534' : '#991b1b',
                            padding: '3px 9px',
                            borderRadius: '12px',
                            fontSize: '11.5px',
                            fontWeight: '700'
                          }}>
                            {inst.status}
                          </span>
                        </td>
                        <td style={{ padding: '12px', textAlign: 'right' }}>
                          <button
                            type="button"
                            onClick={() => handleDeleteInstitute(inst)}
                            disabled={deletingInstId === inst.id}
                            style={{
                              backgroundColor: deletingInstId === inst.id ? '#fca5a5' : '#ef4444',
                              color: '#ffffff',
                              border: 'none',
                              padding: '7px 14px',
                              borderRadius: '6px',
                              cursor: deletingInstId === inst.id ? 'not-allowed' : 'pointer',
                              fontSize: '12px',
                              fontWeight: '700',
                              whiteSpace: 'nowrap'
                            }}
                          >
                            {deletingInstId === inst.id ? 'Deleting...' : '🗑️ Delete'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ── Danger Zone: Delete UBT Exam Sets (Super Admin Settings Only) ─────── */}
        {activeTab === 'ubtDanger' && (
          <div style={{ ...s.card, border: '1.5px solid #fecaca' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '10px' }}>
              <h3 style={{ ...s.cardTitle, margin: 0, color: '#991b1b' }}>🗑️ Delete UBT Exam Sets</h3>
              <button
                type="button"
                onClick={loadExamSetsList}
                disabled={loadingExamSets}
                style={{
                  padding: '6px 12px',
                  borderRadius: '6px',
                  border: '1px solid #cbd5e1',
                  background: '#ffffff',
                  color: '#334155',
                  fontSize: '12px',
                  fontWeight: '600',
                  cursor: loadingExamSets ? 'wait' : 'pointer',
                }}
              >
                {loadingExamSets ? 'Loading...' : '🔄 Refresh'}
              </button>
            </div>

            <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '8px', padding: '12px 14px', fontSize: '13px', color: '#991b1b', marginBottom: '16px' }}>
              ⚠️ <strong>Danger Zone:</strong> Deleting a UBT exam set here permanently removes the exam set, all its questions, exam sessions, and results from the database.
            </div>

            {examSetMsg.text && (
              <div style={s.alert(examSetMsg.isError)}>{examSetMsg.text}</div>
            )}

            <div style={{ display: 'flex', gap: '10px', marginBottom: '16px', flexWrap: 'wrap' }}>
              <input
                type="text"
                placeholder="Search exam set name or package..."
                value={examSearch}
                onChange={(e) => setExamSearch(e.target.value)}
                style={{ ...s.input, flex: '1 1 220px' }}
              />
              <select
                value={examTypeFilter}
                onChange={(e) => setExamTypeFilter(e.target.value)}
                style={{ ...s.input, width: 'auto', minWidth: '150px' }}
              >
                <option value="All">All Types</option>
                <option value="UBT">UBT Exams</option>
                <option value="Chapterwise">Chapterwise</option>
                <option value="MOCK">Mock Tests</option>
              </select>
            </div>

            {(() => {
              const q = examSearch.trim().toLowerCase();
              const filteredSets = examSets.filter((setObj) => {
                const sType = String(setObj.setType || 'UBT').toUpperCase();
                if (examTypeFilter !== 'All') {
                  if (examTypeFilter === 'Chapterwise' && !sType.includes('CHAPTER')) return false;
                  if (examTypeFilter === 'MOCK' && !sType.includes('MOCK')) return false;
                  if (examTypeFilter === 'UBT' && (sType.includes('CHAPTER') || sType.includes('MOCK'))) return false;
                }
                if (!q) return true;
                return (
                  String(setObj.name || '').toLowerCase().includes(q) ||
                  String(setObj.packageName || '').toLowerCase().includes(q) ||
                  String(setObj.creatorInstituteName || '').toLowerCase().includes(q)
                );
              });

              if (loadingExamSets && examSets.length === 0) {
                return (
                  <div style={{ textAlign: 'center', padding: '24px', color: '#64748b', fontSize: '14px' }}>
                    Loading exam sets...
                  </div>
                );
              }

              if (filteredSets.length === 0) {
                return (
                  <div style={{ textAlign: 'center', padding: '24px', color: '#64748b', fontSize: '14px', background: '#f8fafc', borderRadius: '8px', border: '1px dashed #cbd5e1' }}>
                    No exam sets found.
                  </div>
                );
              }

              return (
                <div style={{ overflowX: 'auto', maxHeight: '460px', overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
                    <thead style={{ position: 'sticky', top: 0, zIndex: 1 }}>
                      <tr style={{ backgroundColor: '#f8fafc', borderBottom: '2px solid #e2e8f0', textAlign: 'left', color: '#475569' }}>
                        <th style={{ padding: '9px 10px' }}>Exam Set</th>
                        <th style={{ padding: '9px 8px' }}>Package</th>
                        <th style={{ padding: '9px 8px' }}>Type</th>
                        <th style={{ padding: '9px 8px', textAlign: 'center' }}>Qs</th>
                        <th style={{ padding: '9px 8px' }}>Creator</th>
                        <th style={{ padding: '9px 10px', textAlign: 'right', width: '92px' }}>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredSets.map((setObj) => {
                        const rowKey = setObj.id || setObj.name;
                        const qCount = setObj._count?.questions ?? 0;
                        return (
                          <tr key={rowKey} style={{ borderBottom: '1px solid #e2e8f0' }}>
                            <td style={{ padding: '8px 10px', fontWeight: '700', color: '#0f172a' }}>{setObj.name}</td>
                            <td style={{ padding: '8px', color: '#2563eb', fontWeight: '600', fontSize: '12px' }}>{setObj.packageName || 'Full Set UBT'}</td>
                            <td style={{ padding: '8px', color: '#475569', fontSize: '12px', whiteSpace: 'nowrap' }}>{setObj.setType || 'UBT'}</td>
                            <td style={{ padding: '8px', textAlign: 'center', fontWeight: '700', color: '#334155' }}>{qCount}</td>
                            <td style={{ padding: '8px', color: '#475569', fontSize: '12px' }}>{setObj.creatorInstituteName || 'Super Admin'}</td>
                            <td style={{ padding: '8px 10px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                              <button
                                type="button"
                                onClick={() => handleDeleteExamSet(setObj)}
                                disabled={deletingSetKey === rowKey}
                                style={{
                                  backgroundColor: deletingSetKey === rowKey ? '#fca5a5' : '#dc2626',
                                  color: '#ffffff',
                                  border: 'none',
                                  padding: '5px 10px',
                                  borderRadius: '6px',
                                  cursor: deletingSetKey === rowKey ? 'not-allowed' : 'pointer',
                                  fontSize: '11.5px',
                                  fontWeight: '700',
                                  whiteSpace: 'nowrap'
                                }}
                              >
                                {deletingSetKey === rowKey ? 'Deleting...' : '🗑️ Delete'}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              );
            })()}
          </div>
        )}
      </div>
    </div>
  );
}