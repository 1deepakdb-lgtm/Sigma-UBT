'use client';

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import DesktopAppDownloads from "@/components/DesktopAppDownloads";

export default function LoginPage() {
  const router = useRouter();

  // Active form view: 'login' | 'register' | 'reset'
  const [authMode, setAuthMode] = useState("login");

  // Login form fields
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");

  // Register form fields
  const [regName, setRegName] = useState("");
  const [regIdentifier, setRegIdentifier] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regLanguage, setRegLanguage] = useState(""); // No auto-select: student must choose Korean, Japanese, or Both

  // Reset password form fields (Super Admin, Institute, Student, Staff)
  const [resetIdentifier, setResetIdentifier] = useState("");
  const [resetStep, setResetStep] = useState(1); // 1 = lookup, 2 = select channel & send code, 3 = verify code & set
  const [resetAccountInfo, setResetAccountInfo] = useState(null);
  const [resetChannel, setResetChannel] = useState("whatsapp"); // 'whatsapp' | 'email'
  const [resetEmailInput, setResetEmailInput] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [sentNotice, setSentNotice] = useState("");
  const [whatsappUrl, setWhatsappUrl] = useState("");
  const [resendTimer, setResendTimer] = useState(0);
  const [sendingCode, setSendingCode] = useState(false);
  const [resetCodeInput, setResetCodeInput] = useState("");
  const [resetNewPassword, setResetNewPassword] = useState("");
  const [resetConfirmPassword, setResetConfirmPassword] = useState("");

  // Resend code countdown timer
  useEffect(() => {
    if (resendTimer <= 0) return;
    const interval = setInterval(() => {
      setResendTimer((t) => (t > 0 ? t - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [resendTimer]);

  // Google Sign-In modal state
  const [showGoogleModal, setShowGoogleModal] = useState(false);
  const [googleEmail, setGoogleEmail] = useState("");
  const [googleName, setGoogleName] = useState("");

  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [loading, setLoading] = useState(false);
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [showResetPassword, setShowResetPassword] = useState(false);

  // Initialize Google Identity Services if available in browser
  useEffect(() => {
    try {
      const script = document.createElement("script");
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.defer = true;
      script.onload = () => {
        if (window.google?.accounts?.id && process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID) {
          window.google.accounts.id.initialize({
            client_id: process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID,
            callback: handleGoogleCredentialResponse
          });
        }
      };
      document.body.appendChild(script);
      return () => {
        try {
          document.body.removeChild(script);
        } catch (e) { }
      };
    } catch (err) { }
  }, []);

  // Check URL query parameters for authorization & Auto-Restore Active Session
  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.has("error")) {
        try {
          window.history.replaceState({}, "", window.location.pathname);
        } catch (e) { }
      }

      // Explicit logout: purge all session tokens and keys immediately, never auto-restore
      if (params.has("logout")) {
        try {
          const keysToPurge = [
            'sigma_token', 'sigma_session', 'currentUser', 'currentRole', 'user', 'role',
            'auth', 'studentPhone', 'studentName', 'currentStudentPhone', 'currentStudentName',
            'instituteName', 'currentInstitute', 'currentInstituteId', 'currentInstitutePackage',
            'instituteExamPackage', 'instituteCanUpdateUbtListening', 'billingRole', 'selectedBillingStudent', 'users', 'token',
            'activeSessionId', 'sigma_current_user', 'isFreeStudent', 'isGoogleAuth',
            'currentStudentPackage', 'currentStudentExpiryDate', 'unlockedStudentExamSets',
            'releasedStudentExamSets', 'studentPurchasedSets', 'purchasedPackages',
            'isPurchasedBuyer', 'hasPurchasedExamAccess'
          ];
          keysToPurge.forEach(k => localStorage.removeItem(k));
          sessionStorage.clear();
          document.cookie = 'sigma_session=; Path=/; Expires=Thu, 01 Jan 1970 00:00:01 GMT; Max-Age=0; SameSite=Lax;';
          document.cookie = 'sigma_token=; Path=/; Expires=Thu, 01 Jan 1970 00:00:01 GMT; Max-Age=0; SameSite=Lax;';
          window.history.replaceState({}, "", "/");
        } catch (e) {}
        return;
      }

      // Auto-restore session from localStorage if already logged in
      const savedToken = localStorage.getItem("sigma_token") || localStorage.getItem("sigma_session");
      const savedRole = localStorage.getItem("role") || localStorage.getItem("currentRole");

      if (savedToken) {
        fetch("/api/auth/sync-session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token: savedToken })
        })
          .then((res) => res.json())
          .then((data) => {
            if (data.success && data.user) {
              const role = data.user.role || savedRole;
              let redirectUrl = "/student";
              if (role === "admin") redirectUrl = "/admin";
              else if (role === "institute") redirectUrl = "/institute";
              else if (role === "staff") redirectUrl = "/institute?tab=billing";
              window.location.replace(redirectUrl);
            } else {
              localStorage.removeItem("sigma_token");
              localStorage.removeItem("sigma_session");
            }
          })
          .catch(() => { });
      }
    }
  }, []);

  // Save session state to localStorage and redirect
  const handleAuthSuccess = (userData, token = null) => {
    if (!userData) return;
    const user = userData.user || userData;
    const jwtToken = token || userData.token || null;

    if (jwtToken) {
      localStorage.setItem("sigma_token", jwtToken);
      localStorage.setItem("sigma_session", jwtToken);
      try {
        const secureAttr = window.location.protocol === 'https:' ? '; Secure' : '';
        document.cookie = `sigma_token=${jwtToken}; path=/; max-age=2592000; SameSite=Lax${secureAttr}`;
      } catch (e) { }
    }
    localStorage.setItem("currentUser", user.name || user.username);
    localStorage.setItem("role", user.role || "student");
    localStorage.setItem("currentRole", user.role || "student");
    localStorage.setItem("sigma_current_user", JSON.stringify(user));
    localStorage.setItem("instituteLanguage", user.instituteLanguage || "both");

    if (typeof window !== "undefined") {
      try {
        window.history.replaceState({}, "", window.location.pathname);
      } catch (e) { }
    }

    let redirectUrl = "/";
    if (user.role === "admin") {
      localStorage.setItem("billingRole", "admin");
      localStorage.setItem("instituteLanguage", "both");
      redirectUrl = "/admin";
    } else if (user.role === "institute") {
      const resolvedInstName = user.instituteName || user.institute?.name || user.name;
      localStorage.setItem("currentInstitute", resolvedInstName);
      localStorage.setItem("instituteName", resolvedInstName);
      if (user.instituteId || user.institute?.id) {
        localStorage.setItem("currentInstituteId", user.instituteId || user.institute?.id);
      }
      localStorage.removeItem("isFreeStudent");
      localStorage.removeItem("isGoogleAuth");
      localStorage.setItem("billingRole", "admin");
      if (user.instituteExamPackage || user.institute?.examPackage) {
        const instPkg = user.instituteExamPackage || user.institute?.examPackage;
        localStorage.setItem("instituteExamPackage", instPkg);
        localStorage.setItem("currentInstitutePackage", instPkg);
      }
      localStorage.setItem("instituteCanUpdateUbtListening", user.canUpdateUbtListening ? "true" : "false");
      redirectUrl = "/institute";

      // If signing in as institute by mobile, auto-rotate to landscape while user click gesture is active
      if (typeof window !== "undefined") {
        const isMobile = window.innerWidth <= 1024 || (typeof navigator !== "undefined" && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent));
        if (isMobile) {
          try {
            if (screen.orientation && typeof screen.orientation.lock === "function") {
              screen.orientation.lock("landscape").catch(() => { });
            }
          } catch (e) { }
        }
      }
    } else if (user.role === "staff") {
      localStorage.setItem("currentInstitute", user.instituteName || "Language Institute");
      localStorage.setItem("billingRole", "user");
      redirectUrl = "/institute?tab=billing";

      // If signing in as staff by mobile, auto-rotate to landscape while user click gesture is active
      if (typeof window !== "undefined") {
        const isMobile = window.innerWidth <= 1024 || (typeof navigator !== "undefined" && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent));
        if (isMobile) {
          try {
            if (screen.orientation && typeof screen.orientation.lock === "function") {
              screen.orientation.lock("landscape").catch(() => { });
            }
          } catch (e) { }
        }
      }
    } else {
      // Student role (self-registered, Google, or institute-enrolled student)
      const prevStudentPhone = localStorage.getItem("currentStudentPhone") || localStorage.getItem("studentPhone") || "";
      const studentPhone = user.phone || user.username;
      if (prevStudentPhone && studentPhone && prevStudentPhone !== studentPhone) {
        [
          "unlockedStudentExamSets", "releasedStudentExamSets", "studentPurchasedSets",
          "purchasedPackages", "isPurchasedBuyer", "hasPurchasedExamAccess",
          "currentStudentPackage", "currentStudentExpiryDate", "currentInstitutePackage",
          "instituteExamPackage", "currentInstitute", "currentInstituteId"
        ].forEach((k) => { try { localStorage.removeItem(k); } catch (e) {} });
      }
      localStorage.setItem("currentStudentPhone", studentPhone);
      localStorage.setItem("studentPhone", studentPhone);
      localStorage.setItem("currentStudentName", user.name || user.username);
      if (user.instituteId) {
        localStorage.setItem("currentInstituteId", user.instituteId);
      }
      if (user.instituteExamPackage || user.institute?.examPackage) {
        localStorage.setItem("currentInstitutePackage", user.instituteExamPackage || user.institute?.examPackage);
      }
      const pkgLower = String(user.studentPackage || "").toLowerCase();
      if (user.studentPackage && !pkgLower.includes("google") && !pkgLower.includes("free")) {
        localStorage.setItem("currentStudentPackage", user.studentPackage);
        localStorage.removeItem("isFreeStudent");
        localStorage.removeItem("isGoogleAuth");
        localStorage.removeItem("accountValidity");
      } else {
        localStorage.setItem("currentStudentPackage", "Free Student Access");
        localStorage.setItem("isFreeStudent", "true");
        localStorage.setItem("accountValidity", "Lifetime");
      }
      if (user.expiryDate) {
        localStorage.setItem("currentStudentExpiryDate", user.expiryDate);
      } else {
        localStorage.removeItem("currentStudentExpiryDate");
      }
      if (user.instituteLanguage) {
        localStorage.setItem("instituteLanguage", user.instituteLanguage);
      } else if (regLanguage) {
        localStorage.setItem("instituteLanguage", regLanguage);
      }
      if (user.instituteName) {
        localStorage.setItem("currentInstitute", user.instituteName);
      }
      redirectUrl = "/student";
    }

    window.location.replace(redirectUrl);
  };

  // 1. Existing User Login
  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");

    if (!identifier || !password) {
      setError("Please fill in both fields");
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: identifier.trim(),
          password
        })
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Invalid username or password");
        setLoading(false);
        return;
      }

      handleAuthSuccess(data.user, data.token);
    } catch (err) {
      console.error("Login request failed:", err);
      setError("Server connection failed. Please check your network and try again.");
      setLoading(false);
    }
  };

  // 2. New Student Registration
  const handleRegister = async (e) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");

    if (!regName.trim()) {
      setError("Please enter your full name.");
      return;
    }

    if (!regIdentifier.trim()) {
      setError("Please enter your Gmail address.");
      return;
    }

    if (!/^[^\s@]+@gmail\.com$/i.test(regIdentifier.trim())) {
      setError("Please enter a valid Gmail address (e.g. example@gmail.com) as your User ID.");
      return;
    }

    if (!regPassword || regPassword.length < 4) {
      setError("Password must be at least 4 characters.");
      return;
    }

    if (!regLanguage) {
      setError("Please select your study course (Korean or Japanese).");
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: regName.trim(),
          identifier: regIdentifier.trim(),
          password: regPassword,
          languageTrack: regLanguage
        })
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Registration failed. Please try again.");
        if (data.alreadyExists) {
          setAuthMode("login");
          setIdentifier(regIdentifier.trim());
        }
        setLoading(false);
        return;
      }

      setSuccessMsg("Account created! Granting free student materials access...");
      setTimeout(() => {
        handleAuthSuccess(data.user, data.token);
      }, 350);
    } catch (err) {
      console.error("Registration request failed:", err);
      setError("Server connection failed. Please try again.");
      setLoading(false);
    }
  };

  // Password Strength Evaluator for Super Admin & Institute
  const getPasswordStrength = (pwd) => {
    if (!pwd) return { score: 0, text: 'Required', percent: '0%', color: '#94a3b8' };
    let score = 0;
    if (pwd.length >= 8) score++;
    if (pwd.length >= 12) score++;
    if (/[a-z]/.test(pwd) && /[A-Z]/.test(pwd)) score++;
    if (/[0-9]/.test(pwd)) score++;
    if (/[^a-zA-Z0-9]/.test(pwd)) score++;

    if (score <= 2) return { score, text: 'Weak', percent: '33%', color: '#ef4444' };
    if (score <= 4) return { score, text: 'Good', percent: '66%', color: '#f59e0b' };
    return { score, text: 'Strong', percent: '100%', color: '#16a34a' };
  };

  // Step 1: Look up account for reset
  const handleResetLookup = async (e) => {
    if (e) e.preventDefault();
    setError("");
    setSuccessMsg("");
    setSentNotice("");

    if (!resetIdentifier.trim()) {
      setError("Please enter your Phone number, Username, or Email");
      return;
    }

    let recoveryKey = "";
    if (resetIdentifier.trim().toLowerCase() === "admin") {
      const inputKey = prompt("Super Admin password recovery is protected.\nPlease enter the Admin Recovery Key:");
      if (!inputKey || !inputKey.trim()) {
        setError("Admin Recovery Key is required to recover the Super Admin account.");
        return;
      }
      recoveryKey = inputKey.trim();
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "lookup",
          identifier: resetIdentifier.trim(),
          recoveryKey: recoveryKey || undefined
        })
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "No matching account found");
        setLoading(false);
        return;
      }

      setResetAccountInfo(data);
      if (data.email) {
        setResetEmailInput(data.email);
      }
      setResetCodeInput("");
      setWhatsappUrl("");
      setError("");

      if (data.hasEmail) {
        setResetChannel("email");
        // Directly send 6-digit verification code to the user's Gmail
        try {
          const sendRes = await fetch("/api/auth/reset-password", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "send_code",
              resetToken: data.resetToken,
              channel: "email",
              email: data.email || undefined
            })
          });
          const sendData = await sendRes.json();
          if (sendRes.ok) {
            if (sendData.resetToken) {
              setResetAccountInfo(prev => prev ? { ...prev, resetToken: sendData.resetToken } : prev);
            }
            setCodeSent(true);
            setResendTimer(60);
            setSentNotice(sendData.message || `Verification code sent to ${data.maskedEmail || data.email}!`);
            setResetStep(3);
            setLoading(false);
            return;
          } else {
            setError(sendData.error || "Failed to send verification code to Gmail.");
          }
        } catch (sendErr) {
          console.warn("Direct email dispatch notice:", sendErr);
        }
        setResetStep(2);
        setCodeSent(false);
        setSentNotice("");
      } else if (data.hasWhatsApp) {
        setResetChannel("whatsapp");
        setResetStep(2);
        setCodeSent(false);
        setSentNotice("");
      } else {
        setResetStep(2);
        setCodeSent(false);
        setSentNotice("");
      }
    } catch (err) {
      console.error("Password reset lookup error:", err);
      setError("Failed to connect to server. Please check your network and try again.");
    } finally {
      setLoading(false);
    }
  };

  // Step 2: Send verification code via WhatsApp or Email
  const handleSendResetCode = async (channelChoice) => {
    setError("");
    setSuccessMsg("");
    setSendingCode(true);

    const chosen = channelChoice || resetChannel;
    setResetChannel(chosen);

    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "send_code",
          resetToken: resetAccountInfo?.resetToken,
          channel: chosen,
          email: resetEmailInput.trim() || undefined
        })
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to send verification code");
        setSendingCode(false);
        return;
      }

      if (data.resetToken) {
        setResetAccountInfo(prev => prev ? { ...prev, resetToken: data.resetToken } : prev);
      }
      setCodeSent(true);
      setResendTimer(60);
      setSentNotice(data.message || (chosen === "whatsapp" ? "Verification code sent to WhatsApp!" : "Verification code sent to Email!"));
      if (data.whatsappUrl) {
        setWhatsappUrl(data.whatsappUrl);
        try {
          window.open(data.whatsappUrl, "_blank", "noopener,noreferrer");
        } catch (e) { }
      }
      setResetStep(3);
    } catch (err) {
      console.error("Send reset code error:", err);
      setError("Failed to dispatch code. Please try again.");
    } finally {
      setSendingCode(false);
    }
  };

  // Step 3: Verify code and update password
  const handleResetSubmit = async (e) => {
    if (e) e.preventDefault();
    setError("");
    setSuccessMsg("");

    if (!resetCodeInput.trim()) {
      setError("Please enter the 6-digit verification code received on WhatsApp / Email");
      return;
    }

    if (!resetNewPassword) {
      setError("Please enter a new password");
      return;
    }

    if (resetNewPassword !== resetConfirmPassword) {
      setError("Passwords do not match");
      return;
    }

    if (resetAccountInfo?.isStrongPasswordRequired) {
      if (resetNewPassword.length < 8) {
        setError("Super Admin & Institute passwords must be at least 8 characters long.");
        return;
      }
      if (!/[a-zA-Z]/.test(resetNewPassword) || !/[0-9]/.test(resetNewPassword)) {
        setError("Strong password required: Must contain both letters and numbers.");
        return;
      }
    } else {
      if (resetNewPassword.length < 4) {
        setError("Password must be at least 4 characters long.");
        return;
      }
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reset",
          resetToken: resetAccountInfo?.resetToken,
          code: resetCodeInput.trim(),
          newPassword: resetNewPassword
        })
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to reset password");
        setLoading(false);
        return;
      }

      setSuccessMsg("Password reset successfully! Please sign in with your new password.");
      setIdentifier(resetAccountInfo?.username || resetIdentifier);
      setPassword("");
      setResetStep(1);
      setResetAccountInfo(null);
      setResetNewPassword("");
      setResetConfirmPassword("");
      setResetCodeInput("");
      setCodeSent(false);
      setSentNotice("");
      setWhatsappUrl("");
      setAuthMode("login");
    } catch (err) {
      console.error("Password reset update error:", err);
      setError("Failed to update password. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // 3. Google Sign-In Handler
  const handleGoogleCredentialResponse = async (response) => {
    if (!response?.credential) return;
    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/auth/google", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          credential: response.credential,
          languageTrack: regLanguage
        })
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Google Sign-In failed.");
        setLoading(false);
        return;
      }

      handleAuthSuccess(data.user, data.token);
    } catch (err) {
      setError("Google authentication failed. Please try again.");
      setLoading(false);
    }
  };

  // Derive clean capitalized Full Name from Gmail address (e.g. dwijbhatt8@gmail.com -> Dwij Bhatt)
  const deriveNameFromEmail = (email) => {
    if (!email || !email.includes("@")) return "";
    const local = email.split("@")[0].trim();
    if (!local) return "";
    const parts = local.split(/[._\-+0-9]+/).filter(Boolean);
    if (parts.length > 0) {
      return parts.map(p => p.charAt(0).toUpperCase() + p.slice(1).toLowerCase()).join(" ");
    }
    return local.charAt(0).toUpperCase() + local.slice(1);
  };

  const handleGoogleEmailChange = (val) => {
    setGoogleEmail(val);
    if (val && val.includes("@")) {
      const derived = deriveNameFromEmail(val);
      if (derived) {
        setGoogleName(derived);
      }
    }
  };

  // Manual Google One-Click Auth flow (works across Web, iOS, Android, macOS, Windows)
  const handleManualGoogleAuth = async (e) => {
    e.preventDefault();
    setError("");

    if (!googleEmail || !googleEmail.includes("@")) {
      setError("Please enter a valid Google email address.");
      return;
    }

    if (!regLanguage) {
      setError("Please select your study course (Korean or Japanese) below to continue.");
      return;
    }

    setLoading(true);

    try {
      const derivedName = googleName.trim() || deriveNameFromEmail(googleEmail) || googleEmail.split("@")[0];
      try {
        localStorage.setItem("lastLoginEmail", googleEmail.trim().toLowerCase());
      } catch (e) { }

      const res = await fetch("/api/auth/google", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: googleEmail.trim(),
          name: derivedName,
          languageTrack: regLanguage
        })
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Google Sign-In failed.");
        setLoading(false);
        return;
      }

      setShowGoogleModal(false);
      handleAuthSuccess(data.user, data.token);
    } catch (err) {
      setError("Google Sign-In failed. Please try again.");
      setLoading(false);
    }
  };

  const handleGoogleButtonClick = () => {
    try {
      const savedEmail = localStorage.getItem("lastLoginEmail") || localStorage.getItem("userEmail") || "";
      if (savedEmail && !googleEmail) {
        setGoogleEmail(savedEmail);
        const derived = deriveNameFromEmail(savedEmail);
        if (derived && !googleName) setGoogleName(derived);
      }
      const savedLang = localStorage.getItem("instituteLanguage");
      if (savedLang && ["korean", "japanese"].includes(savedLang) && !regLanguage) {
        setRegLanguage(savedLang);
      }
    } catch (e) { }

    if (window.google?.accounts?.id && process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID) {
      window.google.accounts.id.prompt((notification) => {
        if (notification.isNotDisplayed() || notification.isSkippedMoment()) {
          setShowGoogleModal(true);
        }
      });
    } else {
      setShowGoogleModal(true);
    }
  };

  const containerStyle = {
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    minHeight: "100dvh",
    backgroundColor: "#f1f5f9",
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
    padding: "10px 12px",
    boxSizing: "border-box"
  };

  const cardStyle = {
    backgroundColor: "white",
    padding: "14px 18px",
    borderRadius: "14px",
    boxShadow: "0 10px 28px -5px rgba(0,0,0,0.08)",
    width: "100%",
    maxWidth: "390px",
    textAlign: "center",
    border: "1px solid #e2e8f0",
    boxSizing: "border-box"
  };

  const inputStyle = {
    width: "100%",
    padding: "7px 10px",
    marginBottom: "7px",
    borderRadius: "8px",
    border: "1px solid #cbd5e1",
    fontSize: "13px",
    boxSizing: "border-box",
    backgroundColor: "#f8fafc",
    outline: "none",
    transition: "border-color 0.15s ease"
  };

  const buttonStyle = {
    width: "100%",
    padding: "8px",
    backgroundColor: "#1e3a8a",
    color: "white",
    border: "none",
    borderRadius: "8px",
    fontWeight: "800",
    fontSize: "13.5px",
    cursor: loading ? "not-allowed" : "pointer",
    marginTop: "4px",
    letterSpacing: "0.3px",
    boxShadow: "0 4px 12px rgba(30, 58, 138, 0.2)",
    opacity: loading ? 0.8 : 1,
    transition: "all 0.15s ease"
  };

  return (
    <div style={containerStyle}>
      <div style={cardStyle}>
        {/* ExamJK Logo */}
        <img
          src="/examjk-logo.png"
          alt="ExamJK Logo"
          style={{
            width: "76px",
            height: "auto",
            margin: "0 auto 6px auto",
            display: "block"
          }}
        />

        {/* Tab Toggle: Login vs Register */}
        <div
          style={{
            display: "flex",
            backgroundColor: "#f1f5f9",
            borderRadius: "10px",
            padding: "3px",
            marginBottom: "8px",
            gap: "4px",
            border: "1.5px solid #e2e8f0"
          }}
        >
          <button
            type="button"
            onClick={() => {
              setAuthMode("login");
              setError("");
              setSuccessMsg("");
            }}
            style={{
              flex: 1,
              padding: "8px 6px",
              borderRadius: "8px",
              border: "none",
              fontSize: "12.5px",
              fontWeight: "800",
              cursor: "pointer",
              transition: "all 0.2s cubic-bezier(0.4, 0, 0.2, 1)",
              backgroundColor: authMode === "login" ? "#2563eb" : "transparent",
              backgroundImage: authMode === "login" ? "linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)" : "none",
              color: authMode === "login" ? "#ffffff" : "#64748b",
              boxShadow: authMode === "login" ? "0 4px 14px rgba(37, 99, 235, 0.35)" : "none"
            }}
          >
            Login
          </button>
          <button
            type="button"
            onClick={() => {
              setAuthMode("register");
              setError("");
              setSuccessMsg("");
            }}
            style={{
              flex: 1,
              padding: "8px 6px",
              borderRadius: "8px",
              border: "none",
              fontSize: "12.5px",
              fontWeight: "800",
              cursor: "pointer",
              transition: "all 0.2s cubic-bezier(0.4, 0, 0.2, 1)",
              backgroundColor: authMode === "register" ? "#16a34a" : "transparent",
              backgroundImage: authMode === "register" ? "linear-gradient(135deg, #16a34a 0%, #15803d 100%)" : "none",
              color: authMode === "register" ? "#ffffff" : "#64748b",
              boxShadow: authMode === "register" ? "0 4px 14px rgba(22, 163, 74, 0.35)" : "none"
            }}
          >
            Sign Up
          </button>
        </div>

        {/* Google One-Click Continue Button */}
        <button
          type="button"
          onClick={handleGoogleButtonClick}
          disabled={loading}
          style={{
            width: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "8px",
            padding: "8px 12px",
            borderRadius: "8px",
            border: "1.5px solid #cbd5e1",
            backgroundColor: "#ffffff",
            color: "#1e293b",
            fontSize: "13px",
            fontWeight: "700",
            cursor: loading ? "not-allowed" : "pointer",
            transition: "all 0.15s ease",
            marginBottom: "10px",
            boxShadow: "0 1px 3px rgba(0,0,0,0.04)"
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.borderColor = "#94a3b8";
            e.currentTarget.style.backgroundColor = "#f8fafc";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.borderColor = "#cbd5e1";
            e.currentTarget.style.backgroundColor = "#ffffff";
          }}
        >
          {/* Official Google 'G' SVG Logo */}
          <svg width="16" height="16" viewBox="0 0 24 24">
            <path
              fill="#4285F4"
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
            />
            <path
              fill="#34A853"
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            />
            <path
              fill="#FBBC05"
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
            />
            <path
              fill="#EA4335"
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
            />
          </svg>
          <span>Continue with Google</span>
        </button>

        {/* Divider */}
        <div style={{ display: "flex", alignItems: "center", margin: "8px 0 10px 0" }}>
          <div style={{ flex: 1, height: "1px", backgroundColor: "#e2e8f0" }}></div>
          <span style={{ padding: "0 8px", fontSize: "10.5px", fontWeight: "700", color: "#94a3b8", textTransform: "uppercase" }}>
            Or with {authMode === "login" ? "credentials" : "phone / email"}
          </span>
          <div style={{ flex: 1, height: "1px", backgroundColor: "#e2e8f0" }}></div>
        </div>

        {/* Feedback banners */}
        {error && (
          <div
            style={{
              backgroundColor: "#fee2e2",
              color: "#991b1b",
              padding: "10px 12px",
              borderRadius: "8px",
              marginBottom: "14px",
              fontSize: "13px",
              fontWeight: "600",
              textAlign: "left"
            }}
          >
            <div>{error}</div>
            {error.toLowerCase().includes("too many failed") && (
              <div style={{ marginTop: "6px", fontSize: "12px", color: "#7f1d1d", fontWeight: "normal" }}>
                💡 नयाँ विद्यार्थी हुनुहुन्छ भने माथिको <strong>[ Sign Up ]</strong> ट्याब थिचेर सिधै दर्ता गर्नुहोस् वा केही सेकेन्डपछि पुन: प्रयास गर्नुहोस्।
              </div>
            )}
          </div>
        )}

        {successMsg && (
          <div
            style={{
              backgroundColor: "#dcfce7",
              color: "#166534",
              padding: "10px 12px",
              borderRadius: "8px",
              marginBottom: "14px",
              fontSize: "13px",
              fontWeight: "600",
              textAlign: "left"
            }}
          >
            ✓ {successMsg}
          </div>
        )}

        {/* MODE 1: LOGIN FORM */}
        {authMode === "login" && (
          <form onSubmit={handleLogin} autoComplete="off">
            <div style={{ textAlign: "left", marginBottom: "5px" }}>
              <label style={{ fontSize: "12.5px", fontWeight: "700", color: "#334155" }}>
                User ID:
              </label>
            </div>
            <input
              type="text"
              placeholder="Enter email/phone"
              value={identifier}
              onChange={(e) => {
                setIdentifier(e.target.value);
                if (error) setError("");
              }}
              style={inputStyle}
              autoComplete="username"
              required
            />

            <div style={{ textAlign: "left", marginBottom: "5px" }}>
              <label style={{ fontSize: "12.5px", fontWeight: "700", color: "#334155" }}>
                Password:
              </label>
            </div>
            <div style={{ position: "relative" }}>
              <input
                type={showLoginPassword ? "text" : "password"}
                placeholder="Enter Password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError("");
                }}
                style={{ ...inputStyle, paddingRight: "54px" }}
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                onClick={() => setShowLoginPassword((v) => !v)}
                tabIndex={-1}
                style={{
                  position: "absolute",
                  right: "10px",
                  top: "calc(50% - 6px)",
                  transform: "translateY(-50%)",
                  background: "none",
                  border: "none",
                  color: "#2563eb",
                  fontSize: "12px",
                  fontWeight: "700",
                  cursor: "pointer",
                  padding: "4px"
                }}
              >
                {showLoginPassword ? "Hide" : "Show"}
              </button>
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", alignItems: "center", marginBottom: "12px", marginTop: "-3px" }}>
              <button
                type="button"
                onClick={() => {
                  setAuthMode("reset");
                  if (identifier) setResetIdentifier(identifier);
                  setError("");
                  setSuccessMsg("");
                }}
                style={{
                  background: "none",
                  border: "none",
                  color: "#2563eb",
                  fontSize: "12px",
                  fontWeight: "700",
                  cursor: "pointer",
                  padding: "0 2px",
                  textDecoration: "underline"
                }}
              >
                Forgot Password?
              </button>
            </div>

            <button type="submit" style={buttonStyle} disabled={loading}>
              {loading ? "AUTHENTICATING..." : "SIGN IN"}
            </button>
          </form>
        )}

        {/* MODE 2: REGISTER FORM */}
        {authMode === "register" && (
          <form onSubmit={handleRegister} autoComplete="off">
            <div style={{ textAlign: "left", marginBottom: "5px" }}>
              <label style={{ fontSize: "12.5px", fontWeight: "700", color: "#334155" }}>
                Full Name:
              </label>
            </div>
            <input
              type="text"
              placeholder="Enter Your Full Name"
              value={regName}
              onChange={(e) => setRegName(e.target.value)}
              style={inputStyle}
              required
            />

            <div style={{ textAlign: "left", marginBottom: "5px" }}>
              <label style={{ fontSize: "12.5px", fontWeight: "700", color: "#334155" }}>
                Gmail Address (User ID):
              </label>
            </div>
            <input
              type="email"
              placeholder="e.g. student@gmail.com"
              value={regIdentifier}
              onChange={(e) => setRegIdentifier(e.target.value)}
              style={inputStyle}
              required
            />

            <div style={{ textAlign: "left", marginBottom: "5px" }}>
              <label style={{ fontSize: "12.5px", fontWeight: "700", color: "#334155" }}>
                Create Password:
              </label>
            </div>
            <div style={{ position: "relative" }}>
              <input
                type={showRegPassword ? "text" : "password"}
                placeholder="Create a Secure Password"
                value={regPassword}
                onChange={(e) => setRegPassword(e.target.value)}
                style={{ ...inputStyle, paddingRight: "54px" }}
                required
              />
              <button
                type="button"
                onClick={() => setShowRegPassword((v) => !v)}
                tabIndex={-1}
                style={{
                  position: "absolute",
                  right: "10px",
                  top: "calc(50% - 6px)",
                  transform: "translateY(-50%)",
                  background: "none",
                  border: "none",
                  color: "#2563eb",
                  fontSize: "12px",
                  fontWeight: "700",
                  cursor: "pointer",
                  padding: "4px"
                }}
              >
                {showRegPassword ? "Hide" : "Show"}
              </button>
            </div>

            <div style={{ textAlign: "left", marginBottom: "8px", paddingTop: "4px", borderTop: "1px dashed #e2e8f0" }}>
              <label style={{ fontSize: "12.5px", fontWeight: "800", color: "#1e293b", display: "block" }}>
                Select Your Sector (सेक्टर छान्नुहोस्):
                {!regLanguage ? (
                  <span style={{ color: "#dc2626", fontSize: "11px", fontWeight: "600", marginLeft: "6px" }}>
                    * Required
                  </span>
                ) : (
                  <span style={{ color: "#16a34a", fontSize: "11px", fontWeight: "700", marginLeft: "6px" }}>
                    ✓ {regLanguage === "korean" ? "Korean Sector" : "Japanese Sector"} Selected
                  </span>
                )}
              </label>
              <span style={{ fontSize: "11px", color: "#64748b", display: "block", marginTop: "2px" }}>
                कोरियन छान्दा कोरियन र जापानीज छान्दा जापानीज कोर्स मात्र खुल्नेछ।
              </span>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", marginBottom: "14px" }}>
              {[
                { key: "korean", label: "🇰🇷 Korean Sector", sub: "EPS-TOPIK (Korean Only)", activeBg: "linear-gradient(135deg, #1d4ed8 0%, #1e40af 100%)", activeBorder: "#1d4ed8", activeShadow: "0 4px 12px rgba(29, 78, 216, 0.35)" },
                { key: "japanese", label: "🇯🇵 Japanese Sector", sub: "JLPT / JFT (Japanese Only)", activeBg: "linear-gradient(135deg, #dc2626 0%, #b91c1c 100%)", activeBorder: "#dc2626", activeShadow: "0 4px 12px rgba(220, 38, 38, 0.35)" }
              ].map((opt) => {
                const isSelected = regLanguage === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => { setRegLanguage(opt.key); setError(""); }}
                    style={{
                      padding: "11px 6px",
                      borderRadius: "10px",
                      border: isSelected ? `2px solid ${opt.activeBorder}` : "1.5px solid #cbd5e1",
                      backgroundColor: isSelected ? opt.activeBorder : "#f8fafc",
                      backgroundImage: isSelected ? opt.activeBg : "none",
                      color: isSelected ? "#ffffff" : "#334155",
                      fontWeight: "800",
                      fontSize: "12.5px",
                      cursor: "pointer",
                      boxShadow: isSelected ? opt.activeShadow : "none",
                      transition: "all 0.18s ease",
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      gap: "3px"
                    }}
                  >
                    <span style={{ fontSize: "13.5px" }}>{opt.label}</span>
                    <span style={{ fontSize: "10px", opacity: isSelected ? 0.95 : 0.7, fontWeight: "600" }}>
                      {opt.sub}
                    </span>
                  </button>
                );
              })}
            </div>

            <button
              type="submit"
              style={{
                ...buttonStyle,
                backgroundColor: "#16a34a",
                boxShadow: "0 4px 12px rgba(22, 163, 74, 0.25)"
              }}
              disabled={loading}
            >
              {loading ? "SIGNING UP..." : "SIGN UP"}
            </button>
          </form>
        )}

        {/* MODE 3: FORGOT / RESET PASSWORD FORM (ALL ACCOUNTS) */}
        {authMode === "reset" && (
          <div>
            {/* Header info */}
            <div style={{ marginBottom: "14px", textAlign: "center" }}>
              <div style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "4px 12px",
                background: "#eef2ff",
                color: "#4338ca",
                borderRadius: "20px",
                fontSize: "12px",
                fontWeight: "800",
                marginBottom: "4px"
              }}>
                <span>🔑 Reset Account Password</span>
              </div>
              <p style={{ margin: 0, fontSize: "11.5px", color: "#64748b" }}>
                Self-Service Password Reset for All Accounts
              </p>
            </div>

            {/* STEP 1: Search Account */}
            {resetStep === 1 && (
              <form onSubmit={handleResetLookup} autoComplete="off">
                <div style={{ textAlign: "left", marginBottom: "5px" }}>
                  <label style={{ fontSize: "12.5px", fontWeight: "700", color: "#334155" }}>
                    Phone Number, Username, or ID:
                  </label>
                </div>
                <input
                  type="text"
                  placeholder="e.g. admin or 98XXXXXXXX"
                  value={resetIdentifier}
                  onChange={(e) => setResetIdentifier(e.target.value)}
                  style={inputStyle}
                  autoComplete="username"
                  required
                />
                <div style={{ textAlign: "left", fontSize: "11px", color: "#64748b", marginBottom: "14px", lineHeight: "1.4" }}>
                  💡 Enter <strong>admin</strong> for Super Admin, institute username for Institute, or mobile number for Student.
                </div>

                <button
                  type="submit"
                  style={{
                    ...buttonStyle,
                    backgroundColor: "#4f46e5",
                    backgroundImage: "linear-gradient(135deg, #4f46e5 0%, #4338ca 100%)",
                    boxShadow: "0 4px 14px rgba(79, 70, 229, 0.35)",
                    marginBottom: "10px"
                  }}
                  disabled={loading}
                >
                  {loading ? "SEARCHING ACCOUNT..." : "FIND ACCOUNT & VERIFY"}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setAuthMode("login");
                    setError("");
                  }}
                  style={{
                    width: "100%",
                    padding: "8px",
                    background: "transparent",
                    border: "none",
                    color: "#64748b",
                    fontSize: "12px",
                    fontWeight: "700",
                    cursor: "pointer"
                  }}
                >
                  ← Back to Sign In
                </button>
              </form>
            )}

            {/* STEP 2: Choose Delivery Method (WhatsApp or Email) */}
            {resetStep === 2 && resetAccountInfo && (
              <div>
                {/* Account details card */}
                <div style={{
                  background: "#f8fafc",
                  border: "1.5px solid #e2e8f0",
                  borderRadius: "10px",
                  padding: "12px 14px",
                  marginBottom: "14px",
                  textAlign: "left"
                }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "4px" }}>
                    <span style={{ fontSize: "14px", fontWeight: "800", color: "#0f172a" }}>
                      {resetAccountInfo.name || resetAccountInfo.username}
                    </span>
                    <span style={{
                      fontSize: "10.5px",
                      fontWeight: "800",
                      padding: "2px 8px",
                      borderRadius: "6px",
                      textTransform: "uppercase",
                      letterSpacing: "0.5px",
                      background: resetAccountInfo.role === "admin" ? "#fef2f2" : resetAccountInfo.role === "institute" ? "#eef2ff" : "#f0fdf4",
                      color: resetAccountInfo.role === "admin" ? "#991b1b" : resetAccountInfo.role === "institute" ? "#4338ca" : "#16a34a",
                      border: `1px solid ${resetAccountInfo.role === "admin" ? "#fecaca" : resetAccountInfo.role === "institute" ? "#c7d2fe" : "#bbf7d0"}`
                    }}>
                      {resetAccountInfo.role === "admin" ? "SUPER ADMIN" : resetAccountInfo.role === "institute" ? "INSTITUTE" : resetAccountInfo.role.toUpperCase()}
                    </span>
                  </div>
                  <div style={{ fontSize: "12px", color: "#64748b", display: "flex", flexWrap: "wrap", gap: "8px" }}>
                    <span>Account: <strong style={{ color: "#334155" }}>@{resetAccountInfo.username}</strong></span>
                    {resetAccountInfo.maskedPhone && (
                      <span>&middot; Phone: <strong style={{ color: "#334155" }}>{resetAccountInfo.maskedPhone}</strong></span>
                    )}
                  </div>
                </div>

                <div style={{ textAlign: "left", marginBottom: "12px" }}>
                  <label style={{ fontSize: "12.5px", fontWeight: "800", color: "#1e293b" }}>
                    Choose Verification Delivery Method:
                  </label>
                  <p style={{ margin: "2px 0 0 0", fontSize: "11px", color: "#64748b" }}>
                    Select where you would like to receive your 6-digit password reset code:
                  </p>
                </div>

                {/* Option 1: WhatsApp */}
                <div style={{
                  border: resetChannel === "whatsapp" ? "2px solid #22c55e" : "1.5px solid #e2e8f0",
                  backgroundColor: resetChannel === "whatsapp" ? "#f0fdf4" : "#ffffff",
                  borderRadius: "10px",
                  padding: "12px",
                  marginBottom: "10px",
                  textAlign: "left",
                  cursor: "pointer",
                  transition: "all 0.15s ease"
                }} onClick={() => setResetChannel("whatsapp")}>
                  <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "6px" }}>
                    <div style={{
                      width: "32px",
                      height: "32px",
                      borderRadius: "8px",
                      backgroundColor: "#22c55e",
                      color: "#ffffff",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: "16px",
                      fontWeight: "900",
                      flexShrink: 0
                    }}>
                      💬
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: "13px", fontWeight: "800", color: "#166534" }}>
                        Send Code via WhatsApp
                      </div>
                      <div style={{ fontSize: "11.5px", color: "#15803d" }}>
                        {resetAccountInfo.maskedPhone ? `To registered number: +977 ${resetAccountInfo.maskedPhone}` : "Send 6-digit code to registered WhatsApp"}
                      </div>
                    </div>
                    <input
                      type="radio"
                      name="resetChannelChoice"
                      checked={resetChannel === "whatsapp"}
                      onChange={() => setResetChannel("whatsapp")}
                      style={{ width: "16px", height: "16px", accentColor: "#16a34a", cursor: "pointer" }}
                    />
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSendResetCode("whatsapp");
                    }}
                    disabled={sendingCode}
                    style={{
                      width: "100%",
                      padding: "10px 14px",
                      backgroundColor: "#16a34a",
                      backgroundImage: "linear-gradient(135deg, #16a34a 0%, #15803d 100%)",
                      color: "#ffffff",
                      border: "none",
                      borderRadius: "7px",
                      fontWeight: "800",
                      fontSize: "13px",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "8px",
                      boxShadow: "0 2px 6px rgba(22, 163, 74, 0.25)",
                      marginTop: "4px"
                    }}
                  >
                    <span>📲</span> {sendingCode && resetChannel === "whatsapp" ? "Generating WhatsApp Code..." : "Send Verification Code via WhatsApp"}
                  </button>
                </div>

                {/* Option 2: Email */}
                <div style={{
                  border: resetChannel === "email" ? "2px solid #3b82f6" : "1.5px solid #e2e8f0",
                  backgroundColor: resetChannel === "email" ? "#eff6ff" : "#ffffff",
                  borderRadius: "10px",
                  padding: "12px",
                  marginBottom: "14px",
                  textAlign: "left",
                  cursor: "pointer",
                  transition: "all 0.15s ease"
                }} onClick={() => setResetChannel("email")}>
                  <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "8px" }}>
                    <div style={{
                      width: "32px",
                      height: "32px",
                      borderRadius: "8px",
                      backgroundColor: "#2563eb",
                      color: "#ffffff",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: "16px",
                      fontWeight: "900",
                      flexShrink: 0
                    }}>
                      ✉️
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: "13px", fontWeight: "800", color: "#1e40af" }}>
                        Send Code via Email
                      </div>
                      <div style={{ fontSize: "11.5px", color: "#2563eb" }}>
                        {resetAccountInfo.maskedEmail ? `To: ${resetAccountInfo.maskedEmail}` : "Enter email address to receive 6-digit code"}
                      </div>
                    </div>
                    <input
                      type="radio"
                      name="resetChannelChoice"
                      checked={resetChannel === "email"}
                      onChange={() => setResetChannel("email")}
                      style={{ width: "16px", height: "16px", accentColor: "#2563eb", cursor: "pointer" }}
                    />
                  </div>

                  <div style={{ marginBottom: "8px" }} onClick={(e) => e.stopPropagation()}>
                    <input
                      type="email"
                      placeholder="Enter / Confirm your Email (e.g. name@gmail.com)"
                      value={resetEmailInput}
                      onChange={(e) => setResetEmailInput(e.target.value)}
                      style={{ ...inputStyle, marginBottom: 0, fontSize: "13px", padding: "8px 12px" }}
                      required={resetChannel === "email"}
                    />
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSendResetCode("email");
                    }}
                    disabled={sendingCode}
                    style={{
                      width: "100%",
                      padding: "10px 14px",
                      backgroundColor: "#2563eb",
                      backgroundImage: "linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)",
                      color: "#ffffff",
                      border: "none",
                      borderRadius: "7px",
                      fontWeight: "800",
                      fontSize: "13px",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "8px",
                      boxShadow: "0 2px 6px rgba(37, 99, 235, 0.25)"
                    }}
                  >
                    <span>📧</span> {sendingCode && resetChannel === "email" ? "Dispatching Email..." : "Send Verification Code via Email"}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setResetStep(1);
                    setError("");
                  }}
                  style={{
                    width: "100%",
                    padding: "8px",
                    background: "transparent",
                    border: "none",
                    color: "#64748b",
                    fontSize: "12px",
                    fontWeight: "700",
                    cursor: "pointer"
                  }}
                >
                  ← Search Another Account
                </button>
              </div>
            )}

            {/* STEP 3: Enter Code & Update Password */}
            {resetStep === 3 && resetAccountInfo && (
              <form onSubmit={handleResetSubmit} autoComplete="off">
                {/* Code Dispatch Banner */}
                <div style={{
                  background: resetChannel === "whatsapp" ? "#f0fdf4" : "#eff6ff",
                  border: `1.5px solid ${resetChannel === "whatsapp" ? "#86efac" : "#bfdbfe"}`,
                  borderRadius: "10px",
                  padding: "12px 14px",
                  marginBottom: "14px",
                  textAlign: "center"
                }}>
                  <div style={{ fontSize: "12px", fontWeight: "800", color: resetChannel === "whatsapp" ? "#166534" : "#1e40af", marginBottom: "4px" }}>
                    {resetChannel === "whatsapp" ? "💬 Code Dispatched to WhatsApp!" : "📧 Code Dispatched to Email!"}
                  </div>
                  <div style={{ fontSize: "11.5px", color: resetChannel === "whatsapp" ? "#15803d" : "#2563eb", lineHeight: "1.4" }}>
                    {sentNotice || "Please check your message for the 6-digit verification code."}
                  </div>
                  {resetChannel === "whatsapp" && whatsappUrl && (
                    <div style={{ marginTop: "8px" }}>
                      <a
                        href={whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "6px",
                          backgroundColor: "#16a34a",
                          color: "#ffffff",
                          padding: "6px 14px",
                          borderRadius: "6px",
                          fontSize: "11.5px",
                          fontWeight: "800",
                          textDecoration: "none",
                          boxShadow: "0 2px 6px rgba(22, 163, 74, 0.3)"
                        }}
                      >
                        <span>📲 Open WhatsApp Message ↗</span>
                      </a>
                    </div>
                  )}
                  {resetChannel === "email" && (
                    <div style={{ fontSize: "10.5px", color: "#64748b", marginTop: "4px" }}>
                      💡 Tip: Also check your Spam or Junk folder if not seen in primary inbox.
                    </div>
                  )}
                </div>

                {/* 6-Digit Verification Code input */}
                <div style={{ textAlign: "left", marginBottom: "4px" }}>
                  <label style={{ fontSize: "12px", fontWeight: "800", color: "#334155" }}>
                    Enter 6-Digit Verification Code:
                  </label>
                </div>
                <input
                  type="text"
                  maxLength={6}
                  placeholder="e.g. 123456"
                  value={resetCodeInput}
                  onChange={(e) => setResetCodeInput(e.target.value.replace(/[^0-9]/g, "").slice(0, 6))}
                  style={{
                    ...inputStyle,
                    textAlign: "center",
                    fontSize: "20px",
                    fontWeight: "900",
                    letterSpacing: "6px",
                    padding: "9px 12px",
                    fontFamily: "monospace"
                  }}
                  autoFocus
                  required
                />

                {/* Resend Code Option */}
                <div style={{ textAlign: "right", marginTop: "-4px", marginBottom: "12px" }}>
                  {resendTimer > 0 ? (
                    <span style={{ fontSize: "11px", color: "#94a3b8", fontWeight: "600" }}>
                      Resend code in <strong>{resendTimer}s</strong>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleSendResetCode(resetChannel)}
                      disabled={sendingCode}
                      style={{
                        background: "none",
                        border: "none",
                        color: "#2563eb",
                        fontSize: "11.5px",
                        fontWeight: "700",
                        cursor: "pointer",
                        padding: 0,
                        textDecoration: "underline"
                      }}
                    >
                      Resend Verification Code ↻
                    </button>
                  )}
                </div>

                {/* New Password input */}
                <div style={{ textAlign: "left", marginBottom: "4px" }}>
                  <label style={{ fontSize: "12px", fontWeight: "700", color: "#334155" }}>
                    New Password:
                  </label>
                </div>
                <div style={{ position: "relative" }}>
                  <input
                    type={showResetPassword ? "text" : "password"}
                    placeholder={resetAccountInfo.isStrongPasswordRequired ? "Min 8 chars (e.g. Pass@2026)" : "Min 4 characters"}
                    value={resetNewPassword}
                    onChange={(e) => setResetNewPassword(e.target.value)}
                    style={{ ...inputStyle, paddingRight: "54px" }}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowResetPassword((v) => !v)}
                    tabIndex={-1}
                    style={{
                      position: "absolute",
                      right: "10px",
                      top: "calc(50% - 6px)",
                      transform: "translateY(-50%)",
                      background: "none",
                      border: "none",
                      color: "#2563eb",
                      fontSize: "12px",
                      fontWeight: "700",
                      cursor: "pointer",
                      padding: "4px"
                    }}
                  >
                    {showResetPassword ? "Hide" : "Show"}
                  </button>
                </div>

                {/* Password strength indicator for Super Admin & Institute */}
                {resetAccountInfo.isStrongPasswordRequired && resetNewPassword && (() => {
                  const strength = getPasswordStrength(resetNewPassword);
                  return (
                    <div style={{ textAlign: "left", marginBottom: "10px" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", fontWeight: "700", marginBottom: "3px" }}>
                        <span style={{ color: "#475569" }}>Password Strength:</span>
                        <span style={{ color: strength.color }}>{strength.text}</span>
                      </div>
                      <div style={{ height: "4px", width: "100%", background: "#e2e8f0", borderRadius: "2px", overflow: "hidden" }}>
                        <div style={{ height: "100%", width: strength.percent, background: strength.color, transition: "all 0.2s ease" }} />
                      </div>
                      <span style={{ fontSize: "10.5px", color: "#64748b", marginTop: "2px", display: "block" }}>
                        🛡️ Super Admin & Institute requirement: min 8 characters with letters & numbers.
                      </span>
                    </div>
                  );
                })()}

                {/* Confirm Password input */}
                <div style={{ textAlign: "left", marginBottom: "4px" }}>
                  <label style={{ fontSize: "12px", fontWeight: "700", color: "#334155" }}>
                    Confirm New Password:
                  </label>
                </div>
                <div style={{ position: "relative" }}>
                  <input
                    type={showResetPassword ? "text" : "password"}
                    placeholder="Re-enter your new password"
                    value={resetConfirmPassword}
                    onChange={(e) => setResetConfirmPassword(e.target.value)}
                    style={{ ...inputStyle, paddingRight: "54px" }}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowResetPassword((v) => !v)}
                    tabIndex={-1}
                    style={{
                      position: "absolute",
                      right: "10px",
                      top: "calc(50% - 6px)",
                      transform: "translateY(-50%)",
                      background: "none",
                      border: "none",
                      color: "#2563eb",
                      fontSize: "12px",
                      fontWeight: "700",
                      cursor: "pointer",
                      padding: "4px"
                    }}
                  >
                    {showResetPassword ? "Hide" : "Show"}
                  </button>
                </div>

                <button
                  type="submit"
                  style={{
                    ...buttonStyle,
                    backgroundColor: "#4f46e5",
                    backgroundImage: "linear-gradient(135deg, #4f46e5 0%, #4338ca 100%)",
                    boxShadow: "0 4px 14px rgba(79, 70, 229, 0.35)",
                    marginBottom: "8px"
                  }}
                  disabled={loading}
                >
                  {loading ? "VERIFYING & UPDATING..." : "VERIFY CODE & UPDATE PASSWORD"}
                </button>

                <div style={{ display: "flex", gap: "8px" }}>
                  <button
                    type="button"
                    onClick={() => {
                      setResetStep(2);
                      setError("");
                    }}
                    style={{
                      flex: 1,
                      padding: "7px 10px",
                      background: "#f1f5f9",
                      border: "1px solid #cbd5e1",
                      borderRadius: "6px",
                      fontSize: "11.5px",
                      fontWeight: "700",
                      color: "#475569",
                      cursor: "pointer"
                    }}
                  >
                    ← Change Delivery Method
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setResetStep(1);
                      setError("");
                    }}
                    style={{
                      flex: 1,
                      padding: "7px 10px",
                      background: "#f1f5f9",
                      border: "1px solid #cbd5e1",
                      borderRadius: "6px",
                      fontSize: "11.5px",
                      fontWeight: "700",
                      color: "#475569",
                      cursor: "pointer"
                    }}
                  >
                    Search Other Account
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {/* Windows, macOS, Android, and iOS App Downloads */}
        <DesktopAppDownloads />

        {/* Footer Links: About Us & Support */}
        <div style={{
          marginTop: "10px",
          paddingTop: "8px",
          borderTop: "1px solid #f1f5f9",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: "12px",
          fontSize: "12px"
        }}>
          <button
            type="button"
            onClick={() => router.push("/about")}
            style={{
              background: "none",
              border: "none",
              color: "#2563eb",
              fontWeight: "800",
              cursor: "pointer",
              padding: "4px 8px",
              display: "inline-flex",
              alignItems: "center",
              gap: "4px"
            }}
          >
            <span>ℹ️</span>
            <span>About Us</span>
          </button>
          <span style={{ color: "#cbd5e1" }}>•</span>
          <a
            href="tel:+9779868736491"
            style={{ color: "#64748b", textDecoration: "none", fontWeight: "600" }}
          >
            📞 Contact Us
          </a>
        </div>
      </div>

      {/* Google Email Sign-In Modal */}
      {showGoogleModal && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.7)",
            backdropFilter: "blur(5px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 99999,
            padding: "20px"
          }}
          onClick={() => setShowGoogleModal(false)}
        >
          <div
            style={{
              background: "#ffffff",
              borderRadius: "16px",
              maxWidth: "420px",
              width: "100%",
              padding: "26px",
              boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.25)",
              textAlign: "left"
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <svg width="24" height="24" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                </svg>
                <h3 style={{ margin: 0, fontSize: "17px", fontWeight: "800", color: "#0f172a" }}>
                  Sign in with Google
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGoogleModal(false)}
                style={{
                  background: "#f1f5f9",
                  border: "none",
                  borderRadius: "50%",
                  width: "30px",
                  height: "30px",
                  cursor: "pointer",
                  fontWeight: "800",
                  color: "#475569"
                }}
              >
                ✕
              </button>
            </div>

            <p style={{ margin: "0 0 16px 0", fontSize: "13px", color: "#64748b", lineHeight: "1.5" }}>
              Sign in with your Google Account for instant student access to all free textbooks, audio readers, and dictionaries.
            </p>

            <form onSubmit={handleManualGoogleAuth} autoComplete="on">
              <div style={{ marginBottom: "12px" }}>
                <label style={{ display: "block", fontSize: "12.5px", fontWeight: "700", color: "#334155", marginBottom: "5px" }}>
                  Google Email Address:
                </label>
                <input
                  type="email"
                  name="email"
                  autoComplete="email"
                  placeholder="yourname@gmail.com"
                  value={googleEmail}
                  onChange={(e) => handleGoogleEmailChange(e.target.value)}
                  style={inputStyle}
                  required
                  autoFocus
                />
              </div>

              <div style={{ marginBottom: "16px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "5px" }}>
                  <label style={{ fontSize: "12.5px", fontWeight: "700", color: "#334155" }}>
                    Full Name (Auto from Gmail):
                  </label>
                  {googleName && (
                    <span style={{ fontSize: "10.5px", fontWeight: "700", color: "#16a34a" }}>
                      ✓ Auto-detected from Gmail
                    </span>
                  )}
                </div>
                <input
                  type="text"
                  name="name"
                  autoComplete="name"
                  placeholder="e.g. John Doe"
                  value={googleName}
                  onChange={(e) => setGoogleName(e.target.value)}
                  style={inputStyle}
                />
              </div>

              {/* Study Track Selection at Sign-up */}
              <div style={{ marginBottom: "18px", textAlign: "left" }}>
                <label style={{ display: "block", fontSize: "12.5px", fontWeight: "700", color: "#334155", marginBottom: "6px" }}>
                  Select Study Course (अध्ययन कोर्स रोज्नुहोस्):
                  {!regLanguage ? (
                    <span style={{ color: "#dc2626", fontSize: "11px", fontWeight: "600", marginLeft: "6px" }}>
                      * Required (Choose One)
                    </span>
                  ) : (
                    <span style={{ color: "#2563eb", fontSize: "11px", fontWeight: "700", marginLeft: "6px" }}>
                      ✓ Selected
                    </span>
                  )}
                </label>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
                  {[
                    { key: "korean", label: "🇰🇷 Korean", sub: "EPS-TOPIK" },
                    { key: "japanese", label: "🇯🇵 Japanese", sub: "JLPT / JFT" }
                  ].map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => { setRegLanguage(opt.key); setError(""); }}
                      style={{
                        padding: "10px 4px",
                        borderRadius: "10px",
                        border: regLanguage === opt.key ? "2px solid #2563eb" : "1.5px solid #cbd5e1",
                        backgroundColor: regLanguage === opt.key ? "#2563eb" : "#ffffff",
                        backgroundImage: regLanguage === opt.key ? "linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)" : "none",
                        color: regLanguage === opt.key ? "#ffffff" : "#475569",
                        fontWeight: "800",
                        fontSize: "12px",
                        cursor: "pointer",
                        boxShadow: regLanguage === opt.key ? "0 4px 12px rgba(37, 99, 235, 0.35)" : "none",
                        transition: "all 0.18s ease",
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        gap: "2px"
                      }}
                    >
                      <span style={{ fontSize: "13px" }}>{opt.label}</span>
                      <span style={{ fontSize: "10px", opacity: regLanguage === opt.key ? 0.9 : 0.65, fontWeight: "600" }}>
                        {opt.sub}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ display: "flex", gap: "10px" }}>
                <button
                  type="button"
                  onClick={() => setShowGoogleModal(false)}
                  style={{
                    padding: "11px 16px",
                    background: "#f1f5f9",
                    color: "#475569",
                    border: "none",
                    borderRadius: "8px",
                    fontSize: "13px",
                    fontWeight: "700",
                    cursor: "pointer"
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  style={{
                    flex: 1,
                    padding: "11px",
                    background: "#2563eb",
                    color: "#ffffff",
                    border: "none",
                    borderRadius: "8px",
                    fontSize: "13px",
                    fontWeight: "800",
                    cursor: loading ? "not-allowed" : "pointer"
                  }}
                >
                  {loading ? "Signing in..." : "Continue as Student"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
