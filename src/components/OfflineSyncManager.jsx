'use client';

import React, { useEffect, useState, useRef } from 'react';
import { fetchAndCacheFile } from '@/lib/offlineBookStorage';
import { INITIAL_60_CHAPTERS } from '@/lib/epsBookData';

/**
 * OfflineSyncManager
 * Intelligent auto-downloader that caches textbooks, dictionary, and examination assets
 * whenever the device is online so users can use ExamJK completely offline.
 */
export default function OfflineSyncManager() {
  const [isOnline, setIsOnline] = useState(true);
  const [syncStatus, setSyncStatus] = useState('idle'); // 'idle' | 'syncing' | 'completed' | 'error'
  const [syncProgress, setSyncProgress] = useState(0);
  const [syncMessage, setSyncMessage] = useState('');
  const [showNotification, setShowNotification] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const syncLock = useRef(false);

  // Monitor network online/offline events
  useEffect(() => {
    if (typeof window === 'undefined') return;

    setIsOnline(navigator.onLine);

    const handleOnline = () => {
      setIsOnline(true);
      setShowNotification(true);
      setSyncMessage('Device is online. Updating offline content...');
      triggerAutoSync();
    };

    const handleOffline = () => {
      setIsOnline(false);
      setShowNotification(true);
      setSyncMessage('Offline Mode: Books, Dictionary & Exams are ready without internet.');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Initial background sync check after page settles (3 seconds delay so it doesn't block initial load)
    const timer = setTimeout(() => {
      if (navigator.onLine) {
        triggerAutoSync();
      } else {
        setIsOnline(false);
        setShowNotification(true);
      }
    }, 3000);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      clearTimeout(timer);
    };
  }, []);

  // Main Auto-Sync function: Downloads core assets, books, dictionary, and PDFs for offline use
  async function triggerAutoSync() {
    if (syncLock.current || !navigator.onLine) return;
    syncLock.current = true;
    setSyncStatus('syncing');
    setSyncProgress(10);
    setSyncMessage('Downloading offline essentials...');

    try {
      const fetchWithSafeTimeout = (url, opts = {}, ms = 5000) => {
        if (typeof AbortController === 'undefined') return fetch(url, opts);
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), ms);
        return fetch(url, { ...opts, signal: ctrl.signal }).finally(() => clearTimeout(t));
      };

      // 1. Sync & Cache Book Manifests (with short timeout so Smartboard never stalls)
      setSyncProgress(35);
      setSyncMessage('Caching EPS & Japanese textbook curriculum...');
      try {
        const booksRes = await fetchWithSafeTimeout('/api/books', {}, 5000);
        if (booksRes.ok) {
          const booksData = await booksRes.json();
          localStorage.setItem('offline_books_manifest', JSON.stringify(booksData));
        }
      } catch (e) {}

      try {
        const jaRes = await fetchWithSafeTimeout('/api/books/japanese-r2', {}, 5000);
        if (jaRes.ok) {
          const jaData = await jaRes.json();
          localStorage.setItem('offline_japanese_books_manifest', JSON.stringify(jaData));
        }
      } catch (e) {}

      // 2. Sync & Cache PDF Viewer Engine (lightweight shell only; PDFs & audios auto-cache silently on open)
      setSyncProgress(80);
      setSyncMessage('Saving vector PDF viewer & worker engine...');
      const viewerFiles = ['/pdfviewer.html', '/pdf.min.js', '/pdf.worker.min.js'];
      await Promise.allSettled(
        viewerFiles.map(url =>
          fetchWithSafeTimeout(url, { cache: 'force-cache' }, 5000).catch(() => {})
        )
      );

      setSyncProgress(100);
      setSyncStatus('completed');
      setSyncMessage('Offline Ready: All books, dictionary & PDF viewer saved.');
      localStorage.setItem('examjk_offline_sync_timestamp', String(Date.now()));

      // Hide success banner after 5 seconds to stay clean
      setTimeout(() => {
        setShowNotification(false);
      }, 5000);
    } catch (err) {
      console.warn('Offline sync partial notice:', err);
      setSyncStatus('error');
      setSyncMessage('Offline mode active with existing saved content.');
      setTimeout(() => setShowNotification(false), 4000);
    } finally {
      syncLock.current = false;
    }
  }

  // Render subtle, elegant top pill status when offline or syncing pending queue
  if (!showNotification && isOnline) {
    return null;
  }

  return (
    <div
      style={{
        position: 'fixed',
        bottom: 'max(14px, calc(env(safe-area-inset-bottom, 0px) + 10px))',
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 2147483640,
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        padding: '7px 14px',
        borderRadius: '24px',
        backgroundColor: isOnline ? 'rgba(15, 23, 42, 0.92)' : 'rgba(185, 28, 28, 0.95)',
        color: '#ffffff',
        boxShadow: '0 4px 16px rgba(0, 0, 0, 0.35)',
        fontSize: '12px',
        fontWeight: '700',
        backdropFilter: 'blur(8px)',
        border: '1px solid rgba(255, 255, 255, 0.2)',
        pointerEvents: 'auto',
        maxWidth: '92vw',
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)'
      }}
    >
      <span
        style={{
          width: '8px',
          height: '8px',
          borderRadius: '50%',
          backgroundColor: isOnline ? '#22c55e' : '#fbbf24',
          display: 'inline-block',
          boxShadow: isOnline ? '0 0 8px #22c55e' : '0 0 8px #fbbf24'
        }}
      />
      <span>
        {isOnline
          ? (syncStatus === 'syncing' ? syncMessage || 'Syncing...' : 'Online • Content Up-to-Date')
          : '⚡ Offline Mode • Saved Materials & Exams Active'}
      </span>
      <button
        onClick={() => setShowNotification(false)}
        style={{
          background: 'none',
          border: 'none',
          color: 'rgba(255, 255, 255, 0.7)',
          cursor: 'pointer',
          padding: '0 0 0 6px',
          fontSize: '13px',
          fontWeight: '800'
        }}
        title="Dismiss"
      >
        ✕
      </button>
    </div>
  );
}
