'use client';

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Navbar from "@/components/Navbar";
import { performLogout, getAuthHeaders } from "@/lib/clientAuth";
import {
  EPS_LISTENING_STUDIO_PKG,
  ALL_PACKAGE_NAME,
  hasEpsListeningStudioAccess,
  isAllPackage,
} from "@/lib/packageAccess";

const BASE_INSTITUTE_PACKAGES = [
  "Full Set UBT",
  "100 Set UBT",
  "50 Set UBT",
  "30 Set Chapter UBT",
  "Model Question Bank",
  "Full Set UBT + Model Question Bank",
  EPS_LISTENING_STUDIO_PKG,
  ALL_PACKAGE_NAME,
];

export default function AdminInstitutesPage() {
  const router = useRouter();
  const [institutes, setInstitutes] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(true);
  const [showNewPassword, setShowNewPassword] = useState(true);

  const [formData, setFormData] = useState({
    name: "",
    username: "",
    password: "",
    examPackage: "Full Set UBT",
    subscription: "1 Year",
    logoUrl: "",
    watermarkText: "",
    language: "both",
    newPassword: "",   // admin-initiated password reset for an existing institute
    canUpdateUbtListening: false, // Super Admin authority: allow this particular institute to update UBT exam sets from Listening Studio
  });

  const loadInstitutes = async () => {
    const filterRealInstitutes = (list) =>
      (Array.isArray(list) ? list : []).filter(
        (inst) =>
          inst &&
          !String(inst.id || "").startsWith("examjk-open") &&
          !String(inst.username || "").startsWith("examjk-open")
      );
    try {
      const res = await fetch("/api/admin/institutes", { headers: getAuthHeaders(), cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setInstitutes(filterRealInstitutes(data.institutes));
      } else {
        const saved = JSON.parse(localStorage.getItem("institutes") || "[]");
        setInstitutes(filterRealInstitutes(saved));
      }
    } catch (e) {
      console.error("Failed to load institutes:", e);
      const saved = JSON.parse(localStorage.getItem("institutes") || "[]");
      setInstitutes(filterRealInstitutes(saved));
    }
  };

  useEffect(() => {
    loadInstitutes();
  }, []);

  const handleLogout = () => {
    performLogout();
  };

  const handleInputChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleFileChange = async (e) => {
    const file = e.target.files[0];
    if (file) {
      const form = new FormData();
      form.append("file", file);
      try {
        const res = await fetch("/api/upload", { method: "POST", body: form });
        if (res.ok) {
          const data = await res.json();
          setFormData({ ...formData, logoUrl: data.url });
          return;
        }
      } catch (err) {
        console.error("Upload error:", err);
      }
      // Fallback base64
      const reader = new FileReader();
      reader.onload = (event) => {
        setFormData({ ...formData, logoUrl: event.target.result });
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (editId) {
        const body = {
          id: editId,
          name: formData.name,
          subscription: formData.subscription,
          examPackage: formData.examPackage,
          logoUrl: formData.logoUrl || null,
          watermarkText: formData.watermarkText || null,
          language: formData.language || "both",
          canUpdateUbtListening: Boolean(formData.canUpdateUbtListening),
        };
        // Only send newPassword if super admin filled it in
        if (formData.newPassword && formData.newPassword.trim()) {
          body.newPassword = formData.newPassword.trim();
        }
        const res = await fetch("/api/admin/institutes", {
          method: "PUT",
          headers: getAuthHeaders({ "Content-Type": "application/json" }),
          body: JSON.stringify(body),
        });
        const data = await res.json();
        if (!res.ok) {
          alert("❌ Error: " + (data.error || "Failed to update institute"));
          setLoading(false);
          return;
        }
        alert("✅ Institute updated successfully!");
      } else {
        const rawLoginId = formData.username.trim();
        const isGmailId = /^[^\s@]+@gmail\.com$/i.test(rawLoginId);
        const phoneDigits = rawLoginId.replace(/[^0-9]/g, "");
        const isPhoneId = !rawLoginId.includes("@") && !/[a-zA-Z]/.test(rawLoginId) && phoneDigits.length >= 7 && phoneDigits.length <= 15;
        if (!isGmailId && !isPhoneId) {
          alert("❌ Institute Login ID must be a valid Gmail address (e.g. institute@gmail.com) or phone number.");
          setLoading(false);
          return;
        }
        const res = await fetch("/api/admin/institutes", {
          method: "POST",
          headers: getAuthHeaders({ "Content-Type": "application/json" }),
          body: JSON.stringify({
            name: formData.name,
            username: isGmailId ? rawLoginId.toLowerCase() : (phoneDigits.length >= 10 ? phoneDigits.slice(-10) : phoneDigits),
            password: formData.password,
            subscription: formData.subscription,
            examPackage: formData.examPackage,
            watermarkText: formData.watermarkText || "",
            language: formData.language || "both",
            canUpdateUbtListening: Boolean(formData.canUpdateUbtListening),
          }),
        });
        if (!res.ok) {
          const errData = await res.json();
          alert("❌ Error: " + (errData.error || "Failed to create institute"));
          setLoading(false);
          return;
        }
        alert("✅ Institute created successfully!");
      }
      await loadInstitutes();
      resetForm();
    } catch (err) {
      console.error("Save failed:", err);
      alert("Save failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (inst) => {
    setFormData({
      name: inst.name,
      username: inst.username,
      password: "",
      examPackage: inst.examPackage || "Full Set UBT",
      subscription: inst.subscription || "1 Year",
      logoUrl: inst.logoUrl || "",
      watermarkText: inst.watermarkText || "",
      language: inst.language || "both",
      newPassword: "",
      canUpdateUbtListening: Boolean(inst.canUpdateUbtListening),
    });
    setEditId(inst.id);
    setShowPassword(true);
    setShowNewPassword(true);
    setShowForm(true);
  };

  const resetForm = () => {
    setFormData({
      name: "",
      username: "",
      password: "",
      examPackage: "Full Set UBT",
      subscription: "1 Year",
      logoUrl: "",
      watermarkText: "",
      language: "both",
      newPassword: "",
      canUpdateUbtListening: false,
    });
    setEditId(null);
    setShowPassword(true);
    setShowNewPassword(true);
    setShowForm(false);
  };

  // Derive base package dropdown value + EPS Listening Studio modifier cleanly
  const isAllPkgSelected = isAllPackage(formData.examPackage);
  const rawPkgParts = String(formData.examPackage || "Full Set UBT")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const nonListeningParts = rawPkgParts.filter(
    (p) => p !== EPS_LISTENING_STUDIO_PKG && !p.toLowerCase().includes("eps listening studio")
  );
  const selectedBasePackage = isAllPkgSelected
    ? ALL_PACKAGE_NAME
    : nonListeningParts.length > 0
    ? nonListeningParts.join(", ")
    : EPS_LISTENING_STUDIO_PKG;
  const isListeningOnlySelected = selectedBasePackage === EPS_LISTENING_STUDIO_PKG;
  const hasListeningStudioFlag = hasEpsListeningStudioAccess(formData.examPackage);

  const handleBasePackageChange = (e) => {
    const nextBase = e.target.value;
    if (nextBase === ALL_PACKAGE_NAME || nextBase === EPS_LISTENING_STUDIO_PKG) {
      setFormData((prev) => ({ ...prev, examPackage: nextBase }));
      return;
    }
    const keepListeningFlag = !isAllPkgSelected && !isListeningOnlySelected && hasListeningStudioFlag;
    setFormData((prev) => ({
      ...prev,
      examPackage: keepListeningFlag ? `${nextBase}, ${EPS_LISTENING_STUDIO_PKG}` : nextBase,
    }));
  };

  const handleToggleListeningStudioFlag = (checked) => {
    if (isAllPkgSelected || isListeningOnlySelected) return;
    setFormData((prev) => ({
      ...prev,
      examPackage: checked ? `${selectedBasePackage}, ${EPS_LISTENING_STUDIO_PKG}` : selectedBasePackage,
    }));
  };

  const topNavStyle = {
    backgroundColor: "#1e293b",
    color: "white",
    padding: "15px 30px",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    boxShadow: "0 2px 6px rgba(0,0,0,0.15)",
    flexWrap: "wrap",
    gap: "15px",
    position: "sticky",
    top: 0,
    zIndex: 1000
  };

  const menuContainerStyle = { display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" };
  const navLinkStyle = {
    color: "#cbd5e1",
    textDecoration: "none",
    padding: "8px 14px",
    borderRadius: "6px",
    fontSize: "14px",
    fontWeight: "bold"
  };
  const activeNavLinkStyle = { ...navLinkStyle, backgroundColor: "#2563eb", color: "white" };

  const contentAreaStyle = { padding: "30px", maxWidth: "1200px", margin: "0 auto" };
  const cardStyle = {
    backgroundColor: "white",
    padding: "25px",
    borderRadius: "8px",
    boxShadow: "0 2px 6px rgba(0,0,0,0.05)",
    marginBottom: "20px",
    border: "1px solid #e2e8f0"
  };
  const tableStyle = {
    width: "100%",
    borderCollapse: "collapse",
    backgroundColor: "white",
    boxShadow: "0 2px 4px rgba(0,0,0,0.05)",
    borderRadius: "8px",
    overflow: "hidden"
  };
  const thStyle = {
    backgroundColor: "#f8fafc",
    padding: "14px 16px",
    textAlign: "left",
    borderBottom: "2px solid #e2e8f0",
    color: "#475569",
    fontWeight: "700",
    fontSize: "13px"
  };
  const tdStyle = { padding: "15px", borderBottom: "1px solid #e2e8f0", color: "#1e293b", verticalAlign: "middle" };
  const inputStyle = {
    width: "100%",
    padding: "10px",
    marginBottom: "15px",
    border: "1px solid #cbd5e1",
    borderRadius: "5px",
    boxSizing: "border-box",
    backgroundColor: "white"
  };

  return (
    <div style={{ minHeight: "100vh", backgroundColor: "#f1f5f9", fontFamily: "Arial, sans-serif" }}>
      <Navbar role="admin" />

      <div style={contentAreaStyle}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
          <h2 style={{ color: "#1e293b", margin: 0, fontSize: "22px" }}>Institute Management</h2>
          <button
            onClick={() => (showForm ? resetForm() : setShowForm(true))}
            style={{
              backgroundColor: showForm ? "#ef4444" : "#16a34a",
              color: "white",
              border: "none",
              padding: "10px 20px",
              borderRadius: "6px",
              cursor: "pointer",
              fontWeight: "bold"
            }}
          >
            {showForm ? "Cancel" : "+ Add New Institute"}
          </button>
        </div>

        {showForm && (
          <div style={cardStyle}>
            <h3 style={{ marginTop: 0, color: "#1e293b" }}>{editId ? "Update Institute" : "Register New Institute"}</h3>
            <form onSubmit={handleSubmit} style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "15px" }}>
              <div>
                <label style={{ display: "block", marginBottom: "5px", fontSize: "13px", fontWeight: "bold" }}>
                  Institute Name
                </label>
                <input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleInputChange}
                  required
                  style={inputStyle}
                  placeholder="Enter institute name"
                />
              </div>
              <div>
                <label style={{ display: "block", marginBottom: "5px", fontSize: "13px", fontWeight: "bold" }}>
                  Username / Login ID (Gmail or Phone Number)
                </label>
                <input
                  type="text"
                  name="username"
                  value={formData.username}
                  onChange={handleInputChange}
                  disabled={!!editId}
                  required
                  style={inputStyle}
                  placeholder="e.g. institute@gmail.com or 9812345678"
                />
              </div>
              {!editId && (
                <div>
                  <label style={{ display: "block", marginBottom: "5px", fontSize: "13px", fontWeight: "bold" }}>
                    Password
                  </label>
                  <div style={{ position: "relative", marginBottom: "15px" }}>
                    <input
                      type={showPassword ? "text" : "password"}
                      name="password"
                      value={formData.password}
                      onChange={handleInputChange}
                      required={!editId}
                      style={{ ...inputStyle, marginBottom: 0, paddingRight: "42px" }}
                      placeholder="Create password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      title={showPassword ? "Hide password" : "Show password"}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      style={{
                        position: "absolute",
                        right: "10px",
                        top: "50%",
                        transform: "translateY(-50%)",
                        background: "none",
                        border: "none",
                        cursor: "pointer",
                        fontSize: "16px",
                        padding: "2px 4px",
                        color: "#475569",
                      }}
                    >
                      {showPassword ? "🙈" : "👁️"}
                    </button>
                  </div>
                </div>
              )}
              <div>
                <label style={{ display: "block", marginBottom: "5px", fontSize: "13px", fontWeight: "bold" }}>
                  Assigned Package
                </label>
                <select name="examPackage" value={selectedBasePackage} onChange={handleBasePackageChange} style={inputStyle}>
                  <option value="Full Set UBT">Full Set UBT</option>
                  <option value="100 Set UBT">100 Set UBT</option>
                  <option value="50 Set UBT">50 Set UBT</option>
                  <option value="30 Set Chapter UBT">30 Set Chapter UBT</option>
                  <option value="Model Question Bank">Model Question Bank</option>
                  <option value="Full Set UBT + Model Question Bank">Full Set UBT + Model Question Bank</option>
                  <option value={EPS_LISTENING_STUDIO_PKG}>Dictionary → AI Studio (EPS Listening Studio)</option>
                  <option value={ALL_PACKAGE_NAME}>All Package (All Sets + Dictionary AI Studio EPS Listening)</option>
                  {!BASE_INSTITUTE_PACKAGES.includes(selectedBasePackage) && (
                    <option value={selectedBasePackage}>{selectedBasePackage}</option>
                  )}
                </select>
                <label
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "7px",
                    marginTop: "-8px",
                    marginBottom: "14px",
                    fontSize: "12px",
                    fontWeight: "600",
                    color: hasListeningStudioFlag ? "#15803d" : "#475569",
                    cursor: isAllPkgSelected || isListeningOnlySelected ? "default" : "pointer",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={hasListeningStudioFlag}
                    disabled={isAllPkgSelected || isListeningOnlySelected}
                    onChange={(e) => handleToggleListeningStudioFlag(e.target.checked)}
                  />
                  <span>
                    🎙️ Dictionary → AI Studio → EPS Listening Studio (Q21–Q40) Access
                    {isAllPkgSelected ? " (Included in All Package)" : ""}
                  </span>
                </label>
                <label
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "7px",
                    marginTop: "-6px",
                    marginBottom: "14px",
                    fontSize: "12px",
                    fontWeight: "600",
                    color: formData.canUpdateUbtListening ? "#0369a1" : "#475569",
                    cursor: "pointer",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={Boolean(formData.canUpdateUbtListening)}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        canUpdateUbtListening: e.target.checked,
                      }))
                    }
                  />
                  <span>
                    🎯 Allow UBT Set Listening Update (Particular Institute Only — Save Q21–Q40 to UBT Sets)
                  </span>
                </label>
              </div>
              <div>
                <label style={{ display: "block", marginBottom: "5px", fontSize: "13px", fontWeight: "bold" }}>
                  Subscription Duration
                </label>
                <select name="subscription" value={formData.subscription} onChange={handleInputChange} style={inputStyle}>
                  <option value="1 Month">1 Month</option>
                  <option value="3 Months">3 Months</option>
                  <option value="6 Months">6 Months</option>
                  <option value="1 Year">1 Year</option>
                  <option value="Lifetime">Lifetime</option>
                </select>
              </div>
              <div>
                <label style={{ display: "block", marginBottom: "5px", fontSize: "13px", fontWeight: "bold" }}>
                  Logo Upload (Cloud Storage)
                </label>
                <input type="file" accept="image/*" onChange={handleFileChange} style={inputStyle} />
                {formData.logoUrl && (
                  <img src={formData.logoUrl} alt="Logo preview" style={{ height: "40px", marginTop: "5px" }} />
                )}
              </div>
              <div>
                <label style={{ display: "block", marginBottom: "5px", fontSize: "13px", fontWeight: "bold" }}>
                  🌐 Language Track / Organization
                </label>
                <select 
                  name="language" 
                  value={formData.language || "both"} 
                  onChange={handleInputChange} 
                  style={{ ...inputStyle, border: "2px solid #3b82f6", fontWeight: "600", backgroundColor: "#f8fafc" }}
                >
                  <option value="both">🌐 Both Korean & Japanese (Dual Track)</option>
                  <option value="korean">🇰🇷 Korean (EPS-TOPIK)</option>
                  <option value="japanese">🇯🇵 Japanese (JFT / JLPT)</option>
                </select>
                <p style={{ margin: "2px 0 0 0", fontSize: "11px", color: "#64748b" }}>
                  Controls whether study materials, dictionary, and billing separate or include both languages.
                </p>
              </div>
              <div>
                <label style={{ display: "block", marginBottom: "5px", fontSize: "13px", fontWeight: "bold" }}>
                  Watermark Text
                </label>
                <input
                  type="text"
                  name="watermarkText"
                  value={formData.watermarkText}
                  onChange={handleInputChange}
                  style={inputStyle}
                  placeholder="e.g. institute name shown on exams"
                />
              </div>
              {/* Super Admin Only: Reset institute login password */}
              {editId && (
                <div style={{ gridColumn: "span 2" }}>
                  <label style={{ display: "block", marginBottom: "5px", fontSize: "13px", fontWeight: "bold", color: "#b45309" }}>
                    🔑 Reset Institute Login Password (Super Admin Only — leave blank to keep current)
                  </label>
                  <div style={{ position: "relative", marginBottom: "15px" }}>
                    <input
                      type={showNewPassword ? "text" : "password"}
                      name="newPassword"
                      value={formData.newPassword}
                      onChange={handleInputChange}
                      style={{ ...inputStyle, marginBottom: 0, paddingRight: "42px", border: "1.5px solid #fbbf24", backgroundColor: "#fffbeb" }}
                      placeholder="Enter new password for this institute (optional)"
                      autoComplete="new-password"
                      minLength={6}
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword((prev) => !prev)}
                      title={showNewPassword ? "Hide password" : "Show password"}
                      aria-label={showNewPassword ? "Hide password" : "Show password"}
                      style={{
                        position: "absolute",
                        right: "10px",
                        top: "50%",
                        transform: "translateY(-50%)",
                        background: "none",
                        border: "none",
                        cursor: "pointer",
                        fontSize: "16px",
                        padding: "2px 4px",
                        color: "#92400e",
                      }}
                    >
                      {showNewPassword ? "🙈" : "👁️"}
                    </button>
                  </div>
                  <p style={{ fontSize: "12px", color: "#92400e", marginTop: "4px" }}>
                    ⚠️ Only fill this if you need to reset the institute's login credentials. Min 6 characters.
                  </p>
                </div>
              )}
              <div style={{ gridColumn: "span 2" }}>
                <button
                  type="submit"
                  disabled={loading}
                  style={{
                    backgroundColor: "#2563eb",
                    color: "white",
                    border: "none",
                    padding: "12px",
                    borderRadius: "6px",
                    cursor: loading ? "not-allowed" : "pointer",
                    fontWeight: "bold",
                    width: "100%"
                  }}
                >
                  {loading ? "Processing..." : editId ? "Update Institute" : "Save Institute"}
                </button>
              </div>
            </form>
          </div>
        )}

        <div style={cardStyle}>
          <h3 style={{ marginTop: 0, color: "#1e293b", marginBottom: "15px" }}>Registered Institutes</h3>
          <div style={{ overflowX: "auto" }}>
            <table style={tableStyle}>
              <thead>
                <tr style={{ backgroundColor: "#f8fafc" }}>
                  <th style={{ ...thStyle, borderTopLeftRadius: "8px" }}>Institute Name</th>
                  <th style={thStyle}>Username</th>
                  <th style={thStyle}>Language Track</th>
                  <th style={thStyle}>Total Students</th>
                  <th style={thStyle}>Package & Expiry</th>
                  <th style={thStyle}>Status</th>
                  <th style={{ ...thStyle, borderTopRightRadius: "8px", whiteSpace: "nowrap" }}>Actions</th>
                </tr>
              </thead>
            <tbody>
              {institutes.length === 0 ? (
                <tr>
                  <td colSpan="7" style={{ ...tdStyle, textAlign: "center", color: "#94a3b8" }}>
                    No institutes registered yet.
                  </td>
                </tr>
              ) : (
                institutes.map((inst) => (
                  <tr key={inst.id}>
                    <td style={{ ...tdStyle, fontWeight: "bold" }}>{inst.name}</td>
                    <td style={tdStyle}>{inst.username}</td>
                    <td style={tdStyle}>
                      <span
                        style={{
                          backgroundColor:
                            inst.language === "korean"
                              ? "#eff6ff"
                              : inst.language === "japanese"
                              ? "#fdf2f8"
                              : "#f0fdf4",
                          color:
                            inst.language === "korean"
                              ? "#1d4ed8"
                              : inst.language === "japanese"
                              ? "#be185d"
                              : "#15803d",
                          border: `1px solid ${
                            inst.language === "korean"
                              ? "#bfdbfe"
                              : inst.language === "japanese"
                              ? "#fbcfe8"
                              : "#bbf7d0"
                          }`,
                          padding: "3px 8px",
                          borderRadius: "12px",
                          fontSize: "11px",
                          fontWeight: "700",
                          whiteSpace: "nowrap"
                        }}
                      >
                        {inst.language === "korean"
                          ? "🇰🇷 Korean"
                          : inst.language === "japanese"
                          ? "🇯🇵 Japanese"
                          : "🌐 Both (Dual)"}
                      </span>
                    </td>
                    <td style={tdStyle}>{inst.studentCount || 0}</td>
                    <td style={tdStyle}>
                      <span style={{ fontWeight: "bold", color: "#2563eb" }}>{inst.examPackage}</span>
                      {inst.canUpdateUbtListening && (
                        <span
                          style={{
                            display: "inline-block",
                            marginLeft: "6px",
                            backgroundColor: "#e0f2fe",
                            color: "#0369a1",
                            border: "1px solid #7dd3fc",
                            padding: "1px 6px",
                            borderRadius: "10px",
                            fontSize: "10.5px",
                            fontWeight: "700",
                          }}
                        >
                          🎯 UBT Listening Update
                        </span>
                      )}
                      <br />
                      <span style={{ fontSize: "12px", color: inst.status === "Expired" ? "#dc2626" : "#475569" }}>
                        {inst.subscription === "Lifetime" || (inst.expireDate && inst.expireDate >= "2099-01-01") ? "Lifetime Access" : `Ends: ${inst.expireDate}`}
                      </span>
                    </td>
                    <td style={tdStyle}>
                      <span
                        style={{
                          backgroundColor: inst.status === "Active" ? "#dcfce7" : "#fee2e2",
                          color: inst.status === "Active" ? "#166534" : "#991b1b",
                          padding: "4px 10px",
                          borderRadius: "12px",
                          fontSize: "12px",
                          fontWeight: "bold"
                        }}
                      >
                        {inst.status}
                      </span>
                    </td>
                    <td style={{ ...tdStyle, whiteSpace: "nowrap" }}>
                      <div style={{ display: "inline-flex", alignItems: "center", gap: "6px", flexWrap: "nowrap" }}>
                        <button
                          onClick={() => handleEdit(inst)}
                          style={{
                            backgroundColor: "#2563eb",
                            color: "white",
                            border: "none",
                            padding: "6px 14px",
                            borderRadius: "4px",
                            cursor: "pointer",
                            fontSize: "12px",
                            fontWeight: "bold",
                            whiteSpace: "nowrap"
                          }}
                        >
                          Update
                        </button>
                        <button
                          onClick={() => {
                            window.open(`/institute?tab=billing&superadmin=true&institute=${encodeURIComponent(inst.name)}&instId=${inst.id}`, '_blank');
                          }}
                          style={{
                            backgroundColor: "#0d9488",
                            color: "white",
                            border: "none",
                            padding: "6px 12px",
                            borderRadius: "4px",
                            cursor: "pointer",
                            fontSize: "12px",
                            fontWeight: "bold",
                            whiteSpace: "nowrap"
                          }}
                          title="Configure Google Sheet & Drive Cloud Setup for this institute (Super Admin Unrestricted)"
                        >
                          📊 Cloud Setup
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        </div>
      </div>
    </div>
  );
}
