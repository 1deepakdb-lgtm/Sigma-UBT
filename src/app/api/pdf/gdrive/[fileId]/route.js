import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

/**
 * High-speed Google Drive PDF proxy with full HTTP 206 Range streaming support.
 * Keeps PDFs same-origin for pdfviewer.html (2.5x-3.0x crisp vector quality + offline cache).
 */
export async function GET(req, context) {
  try {
    const params = await context.params;
    const rawId = params?.fileId || '';
    const fileId = String(rawId).replace(/[^a-zA-Z0-9_-]/g, '');
    if (!fileId || fileId.length < 15) {
      return NextResponse.json({ error: 'Invalid Google Drive file ID' }, { status: 400 });
    }

    const driveUrl = `https://drive.usercontent.google.com/download?id=${encodeURIComponent(fileId)}&export=download&confirm=t`;
    const reqHeaders = new Headers();
    const rangeHeader = req.headers.get('range');
    if (rangeHeader) {
      reqHeaders.set('Range', rangeHeader);
    }
    reqHeaders.set('User-Agent', 'Mozilla/5.0 (compatible; ExamJK/1.0)');

    const upstream = await fetch(driveUrl, {
      method: 'GET',
      headers: reqHeaders,
      redirect: 'follow',
    });

    if (!upstream.ok && upstream.status !== 206) {
      return NextResponse.json(
        { error: `Failed to fetch PDF from Google Drive (${upstream.status})` },
        { status: upstream.status || 502 }
      );
    }

    const resHeaders = new Headers();
    resHeaders.set('Content-Type', 'application/pdf');
    resHeaders.set('Accept-Ranges', 'bytes');
    resHeaders.set('Cache-Control', 'public, max-age=31536000, immutable');
    resHeaders.set('Content-Disposition', 'inline');

    const contentLength = upstream.headers.get('content-length');
    if (contentLength) resHeaders.set('Content-Length', contentLength);

    const contentRange = upstream.headers.get('content-range');
    if (contentRange) resHeaders.set('Content-Range', contentRange);

    return new NextResponse(upstream.body, {
      status: upstream.status,
      headers: resHeaders,
    });
  } catch (err) {
    console.error('Google Drive PDF proxy error:', err);
    return NextResponse.json({ error: 'Unable to stream PDF from Google Drive' }, { status: 500 });
  }
}
