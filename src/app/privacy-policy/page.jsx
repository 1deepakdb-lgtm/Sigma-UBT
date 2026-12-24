'use client';

import React from 'react';
import { useRouter } from 'next/navigation';

export default function PrivacyPolicyPage() {
  const router = useRouter();

  const sectionStyle = {
    marginBottom: '22px'
  };

  const headingStyle = {
    fontSize: '17px',
    fontWeight: '800',
    color: '#003b73',
    marginBottom: '8px'
  };

  const textStyle = {
    fontSize: '14.5px',
    lineHeight: 1.7,
    color: '#334155',
    margin: '0 0 8px 0'
  };

  const listStyle = {
    margin: '6px 0 8px 20px',
    padding: 0,
    fontSize: '14.5px',
    lineHeight: 1.7,
    color: '#334155'
  };

  return (
    <div style={{
      minHeight: '100vh',
      backgroundColor: '#f8fafc',
      fontFamily: 'system-ui, -apple-system, sans-serif'
    }}>
      {/* Top Universal Navbar */}
      <header style={{
        position: 'sticky',
        top: 0,
        zIndex: 50,
        backgroundColor: '#003b73',
        backgroundImage: 'linear-gradient(135deg, #002b5c 0%, #003b73 60%, #004b93 100%)',
        color: '#ffffff',
        padding: '12px 20px',
        boxShadow: '0 4px 14px rgba(0,0,0,0.15)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between'
      }}>
        <div
          onClick={() => router.push('/')}
          style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }}
        >
          <img
            src="/examjk-logo.png"
            alt="ExamJK Logo"
            style={{ width: '36px', height: '36px', objectFit: 'contain', backgroundColor: '#ffffff', borderRadius: '8px', padding: '2px' }}
          />
          <div>
            <div style={{ fontSize: '18px', fontWeight: '900', letterSpacing: '-0.3px', lineHeight: 1.1 }}>
              ExamJK
            </div>
            <div style={{ fontSize: '11px', color: '#93c5fd', fontWeight: '600' }}>
              Exam Japanese and Korean
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            if (typeof window !== 'undefined' && window.history.length > 1) {
              router.back();
            } else {
              router.push('/');
            }
          }}
          style={{
            backgroundColor: 'rgba(255,255,255,0.15)',
            color: '#ffffff',
            border: '1px solid rgba(255,255,255,0.3)',
            borderRadius: '8px',
            padding: '7px 14px',
            fontSize: '13px',
            fontWeight: '800',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px'
          }}
        >
          <span>←</span>
          <span>Back to Home</span>
        </button>
      </header>

      {/* Main Content */}
      <main style={{ maxWidth: '900px', margin: '0 auto', padding: '28px 16px 48px' }}>
        <div style={{
          backgroundColor: '#ffffff',
          borderRadius: '14px',
          padding: '28px 24px',
          boxShadow: '0 4px 20px rgba(15, 23, 42, 0.06)',
          border: '1px solid #e2e8f0'
        }}>
          <h1 style={{ fontSize: '26px', fontWeight: '900', color: '#0f172a', margin: '0 0 6px 0' }}>
            Privacy Policy
          </h1>
          <p style={{ fontSize: '13px', color: '#64748b', margin: '0 0 24px 0', fontWeight: '600' }}>
            Effective Date: December 24, 2026 &nbsp;|&nbsp; App: ExamJK (com.examjk.app) &nbsp;|&nbsp; Website: https://examjk.com
          </p>

          <div style={sectionStyle}>
            <p style={textStyle}>
              ExamJK (&ldquo;Exam Japanese and Korean&rdquo;, &ldquo;we&rdquo;, &ldquo;our&rdquo;, or &ldquo;us&rdquo;) operates the ExamJK web platform
              (<strong>https://examjk.com</strong>) and the ExamJK Android mobile application. This Privacy Policy explains how we collect,
              use, store, and protect your information when you use our services.
            </p>
          </div>

          <div style={sectionStyle}>
            <h2 style={headingStyle}>1. Information We Collect</h2>
            <p style={textStyle}>When you register, sign in, or use ExamJK, we may collect the following information:</p>
            <ul style={listStyle}>
              <li><strong>Account Information:</strong> Full name, phone number or email address, username, password (stored securely in hashed form), selected language track (Korean or Japanese), and institute affiliation if applicable.</li>
              <li><strong>Educational &amp; Exam Activity:</strong> Mock test attempts, UBT/CBT practice answers, scores, and learning progress.</li>
              <li><strong>Device &amp; Offline Storage:</strong> Study materials (books/PDFs and audio) cached locally on your device for faster loading and offline study access.</li>
            </ul>
          </div>

          <div style={sectionStyle}>
            <h2 style={headingStyle}>2. How We Use Your Information</h2>
            <ul style={listStyle}>
              <li>To create and authenticate your student, staff, or institute account.</li>
              <li>To deliver Korean (EPS-TOPIK) and Japanese (JLPT/JFT) mock exams, listening tests, study books, and dictionary features.</li>
              <li>To display your exam results, performance history, and institute notices.</li>
              <li>To provide customer support and maintain platform security and reliability.</li>
            </ul>
          </div>

          <div style={sectionStyle}>
            <h2 style={headingStyle}>3. Data Security &amp; Encryption</h2>
            <p style={textStyle}>
              All data transmitted between the ExamJK app/website and our servers is encrypted in transit using HTTPS (TLS).
              Passwords are protected using strong cryptographic hashing, and access to student and institute records is restricted by role-based authentication.
            </p>
          </div>

          <div style={sectionStyle}>
            <h2 style={headingStyle}>4. Data Sharing &amp; Third Parties</h2>
            <p style={textStyle}>
              We do <strong>not</strong> sell, rent, or trade your personal information to third parties. Information is only accessible to authorized
              administrators or your linked training institute for managing your courses, exams, and enrollment records.
            </p>
          </div>

          <div style={sectionStyle}>
            <h2 style={headingStyle}>5. Account &amp; Data Deletion</h2>
            <p style={textStyle}>
              You may request deletion of your ExamJK account and associated personal data at any time by contacting our support team via phone/WhatsApp at
              <strong> +977-9868736491</strong> or <strong>+977-9806100148</strong>, or through your registered institute administrator.
              Upon verification, we will delete your account data within 7 business days unless retention is required by law.
            </p>
          </div>

          <div style={sectionStyle}>
            <h2 style={headingStyle}>6. Children&apos;s Privacy</h2>
            <p style={textStyle}>
              ExamJK is designed for language learners and exam candidates aged 13 and above. We do not knowingly collect personal information from children under 13 without parental or guardian consent.
            </p>
          </div>

          <div style={{ ...sectionStyle, marginBottom: 0 }}>
            <h2 style={headingStyle}>7. Contact Us</h2>
            <p style={textStyle}>
              If you have any questions about this Privacy Policy or your data, please contact us:
            </p>
            <ul style={listStyle}>
              <li><strong>Platform:</strong> ExamJK — Exam Japanese and Korean (https://examjk.com)</li>
              <li><strong>Address:</strong> Samakhushi Chowk, Kathmandu, Nepal</li>
              <li><strong>Phone / WhatsApp:</strong> +977-9868736491, +977-9806100148</li>
            </ul>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer style={{
        textAlign: 'center',
        padding: '24px 16px',
        fontSize: '13px',
        color: '#64748b',
        borderTop: '1px solid #e2e8f0',
        backgroundColor: '#ffffff'
      }}>
        <div>&copy; {new Date().getFullYear()} ExamJK (examjk.com) — All rights reserved.</div>
        <div style={{ marginTop: '4px', fontSize: '12px', color: '#94a3b8' }}>
          Samakhushi Chowk, Kathmandu, Nepal | Phone: +977-9868736491, +977-9806100148
        </div>
      </footer>
    </div>
  );
}
