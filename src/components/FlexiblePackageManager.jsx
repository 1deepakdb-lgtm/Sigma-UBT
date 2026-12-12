'use client';

import React, { useState, useEffect } from 'react';

export default function FlexiblePackageManager({ isAdmin = false }) {
  const [packages, setPackages] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState(null);

  // Create Package form state (Main Admin only)
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [packageType, setPackageType] = useState('COMBINED');
  const [isFree, setIsFree] = useState(true);
  const [priceNpr, setPriceNpr] = useState('0');
  const [durationDays, setDurationDays] = useState('30');

  // Assign Package form state (Main Admin only)
  const [assignPkgId, setAssignPkgId] = useState('');
  const [targetType, setTargetType] = useState('INSTITUTE');
  const [targetId, setTargetId] = useState('');
  const [assignmentType, setAssignmentType] = useState('FREE');
  const [assignDays, setAssignDays] = useState('30');

  const loadData = async () => {
    setLoading(true);
    try {
      const [pkgRes, assignRes] = await Promise.all([
        fetch(isAdmin ? '/api/flexible-packages' : '/api/flexible-packages/my', { cache: 'no-store' }),
        fetch('/api/flexible-packages/assign', { cache: 'no-store' })
      ]);
      if (pkgRes.ok) {
        const d = await pkgRes.json();
        setPackages(d.packages || []);
        if (!assignPkgId && d.packages?.length > 0) {
          setAssignPkgId(String(d.packages[0].id));
        }
      }
      if (assignRes.ok) {
        const a = await assignRes.json();
        setAssignments(a.assignments || []);
      }
    } catch (err) {
      console.error('Error loading flexible packages:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [isAdmin]);

  const handleCreatePackage = async (e) => {
    e.preventDefault();
    setMessage(null);
    try {
      const res = await fetch('/api/flexible-packages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          description,
          packageType,
          isFree,
          priceNpr: isFree ? 0 : Number(priceNpr) || 0,
          durationDays: Number(durationDays) || 30
        })
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage({ type: 'error', text: data.error || 'Failed to create package' });
        return;
      }
      setName('');
      setDescription('');
      setMessage({ type: 'success', text: 'Flexible package created successfully.' });
      await loadData();
    } catch {
      setMessage({ type: 'error', text: 'Network error while creating package.' });
    }
  };

  const handleAssignPackage = async (e) => {
    e.preventDefault();
    setMessage(null);
    if (!assignPkgId || !targetId) {
      setMessage({ type: 'error', text: 'Please select a package and enter Target ID.' });
      return;
    }
    try {
      const res = await fetch('/api/flexible-packages/assign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          packageId: Number(assignPkgId),
          targetType,
          instituteId: targetType === 'INSTITUTE' ? Number(targetId) : null,
          studentId: targetType === 'STUDENT' ? Number(targetId) : null,
          assignmentType,
          durationDays: Number(assignDays) || 30
        })
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage({ type: 'error', text: data.error || 'Failed to assign package' });
        return;
      }
      setTargetId('');
      setMessage({ type: 'success', text: 'Package assigned successfully.' });
      await loadData();
    } catch {
      setMessage({ type: 'error', text: 'Network error while assigning package.' });
    }
  };

  const handleRevoke = async (id) => {
    try {
      const res = await fetch(`/api/flexible-packages/assign?id=${id}`, { method: 'DELETE' });
      if (res.ok) {
        setMessage({ type: 'success', text: 'Assignment revoked.' });
        await loadData();
      }
    } catch {}
  };

  return (
    <div style={{ maxWidth: '1100px', margin: '0 auto', padding: '16px', fontFamily: 'system-ui, -apple-system, sans-serif' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '20px' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '22px', fontWeight: 800, color: '#0f172a' }}>
            Flexible UBT & Listening Packages
          </h1>
          <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#475569' }}>
            Independent package management for UBT sets, Listening audio, expiry &amp; role-based access
          </p>
        </div>
      </div>

      {message && (
        <div style={{
          padding: '10px 14px',
          borderRadius: '8px',
          marginBottom: '16px',
          fontSize: '13.5px',
          fontWeight: 600,
          backgroundColor: message.type === 'error' ? '#fef2f2' : '#ecfdf5',
          color: message.type === 'error' ? '#b91c1c' : '#047857',
          border: `1px solid ${message.type === 'error' ? '#fecaca' : '#a7f3d0'}`
        }}>
          {message.text}
        </div>
      )}

      {isAdmin && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '16px', marginBottom: '24px' }}>
          {/* Create Package Card */}
          <form onSubmit={handleCreatePackage} style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px' }}>
            <h2 style={{ margin: '0 0 12px', fontSize: '16px', fontWeight: 800, color: '#1e293b' }}>Create Flexible Package</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <input
                type="text"
                placeholder="Package Name (e.g. EPS Listening Pro 30 Days)"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                style={{ padding: '9px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13.5px' }}
              />
              <input
                type="text"
                placeholder="Description (optional)"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                style={{ padding: '9px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13.5px' }}
              />
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <select value={packageType} onChange={(e) => setPackageType(e.target.value)} style={{ flex: 1, padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13.5px' }}>
                  <option value="COMBINED">Combined (UBT + Listening)</option>
                  <option value="UBT">UBT Only</option>
                  <option value="LISTENING">Listening Only</option>
                </select>
                <input
                  type="number"
                  min="1"
                  placeholder="Days"
                  value={durationDays}
                  onChange={(e) => setDurationDays(e.target.value)}
                  style={{ width: '90px', padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13.5px' }}
                />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '13.5px', fontWeight: 600 }}>
                  <input type="checkbox" checked={isFree} onChange={(e) => setIsFree(e.target.checked)} />
                  Free Package
                </label>
                {!isFree && (
                  <input
                    type="number"
                    min="0"
                    placeholder="Price (NPR)"
                    value={priceNpr}
                    onChange={(e) => setPriceNpr(e.target.value)}
                    style={{ flex: 1, padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13.5px' }}
                  />
                )}
              </div>
              <button type="submit" style={{ background: '#2563eb', color: '#fff', border: 'none', borderRadius: '8px', padding: '10px', fontWeight: 700, cursor: 'pointer' }}>
                + Create Package
              </button>
            </div>
          </form>

          {/* Assign Package Card */}
          <form onSubmit={handleAssignPackage} style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px' }}>
            <h2 style={{ margin: '0 0 12px', fontSize: '16px', fontWeight: 800, color: '#1e293b' }}>Assign Package (Institute / Student)</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <select value={assignPkgId} onChange={(e) => setAssignPkgId(e.target.value)} style={{ padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13.5px' }}>
                <option value="">Select Package...</option>
                {packages.map((p) => (
                  <option key={p.id} value={p.id}>{p.name} ({p.packageType})</option>
                ))}
              </select>
              <div style={{ display: 'flex', gap: '8px' }}>
                <select value={targetType} onChange={(e) => setTargetType(e.target.value)} style={{ flex: 1, padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13.5px' }}>
                  <option value="INSTITUTE">Institute</option>
                  <option value="STUDENT">Individual Student</option>
                </select>
                <input
                  type="number"
                  min="1"
                  placeholder={targetType === 'INSTITUTE' ? 'Institute ID' : 'Student User ID'}
                  value={targetId}
                  onChange={(e) => setTargetId(e.target.value)}
                  required
                  style={{ flex: 1, padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13.5px' }}
                />
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <select value={assignmentType} onChange={(e) => setAssignmentType(e.target.value)} style={{ flex: 1, padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13.5px' }}>
                  <option value="FREE">Free Assignment (Instant Unlock)</option>
                  <option value="PAID">Paid (Requires Payment Verification)</option>
                </select>
                <input
                  type="number"
                  min="1"
                  placeholder="Valid Days"
                  value={assignDays}
                  onChange={(e) => setAssignDays(e.target.value)}
                  style={{ width: '100px', padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13.5px' }}
                />
              </div>
              <button type="submit" style={{ background: '#059669', color: '#fff', border: 'none', borderRadius: '8px', padding: '10px', fontWeight: 700, cursor: 'pointer' }}>
                Assign Package
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Assignments / Active Packages List */}
      <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px' }}>
        <h2 style={{ margin: '0 0 12px', fontSize: '16px', fontWeight: 800, color: '#1e293b' }}>
          {isAdmin ? 'All Package Assignments' : 'My Active Packages'}
        </h2>
        {loading ? (
          <p style={{ fontSize: '13.5px', color: '#64748b' }}>Loading packages...</p>
        ) : assignments.length === 0 ? (
          <p style={{ fontSize: '13.5px', color: '#64748b' }}>No package assignments found.</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #e2e8f0', textAlign: 'left', color: '#475569' }}>
                  <th style={{ padding: '8px' }}>Package</th>
                  <th style={{ padding: '8px' }}>Type</th>
                  <th style={{ padding: '8px' }}>Target</th>
                  <th style={{ padding: '8px' }}>Payment</th>
                  <th style={{ padding: '8px' }}>Expires</th>
                  <th style={{ padding: '8px' }}>Status</th>
                  {isAdmin && <th style={{ padding: '8px' }}>Action</th>}
                </tr>
              </thead>
              <tbody>
                {assignments.map((a) => {
                  const isExpired = new Date(a.expiresAt) <= new Date();
                  return (
                    <tr key={a.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '8px', fontWeight: 700 }}>{a.package?.name || `Pkg #${a.packageId}`}</td>
                      <td style={{ padding: '8px' }}>{a.package?.packageType}</td>
                      <td style={{ padding: '8px' }}>{a.targetType} #{a.targetType === 'INSTITUTE' ? a.instituteId : a.studentId}</td>
                      <td style={{ padding: '8px' }}>{a.paymentStatus}</td>
                      <td style={{ padding: '8px' }}>{new Date(a.expiresAt).toLocaleDateString()}</td>
                      <td style={{ padding: '8px', fontWeight: 700, color: (!a.isActive || isExpired) ? '#dc2626' : '#059669' }}>
                        {!a.isActive ? 'Inactive' : isExpired ? 'Expired' : 'Active'}
                      </td>
                      {isAdmin && (
                        <td style={{ padding: '8px' }}>
                          {a.isActive && (
                            <button onClick={() => handleRevoke(a.id)} style={{ background: '#fee2e2', color: '#b91c1c', border: 'none', borderRadius: '6px', padding: '4px 10px', cursor: 'pointer', fontSize: '12px', fontWeight: 600 }}>
                              Revoke
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
