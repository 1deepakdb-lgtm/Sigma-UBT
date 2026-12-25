import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { hashPassword, signToken } from '@/lib/auth';
import { getOrCreateOpenInstitute } from '@/lib/openInstitute';
import { getRateLimitKey, checkRateLimit, recordFailedAttempt } from '@/lib/rateLimiter';

export async function POST(req) {
  try {
    const rateLimitKey = `reg:${getRateLimitKey(req)}`;
    const { limited, retryAfterMs } = checkRateLimit(rateLimitKey);
    if (limited) {
      const minutesLeft = Math.ceil(retryAfterMs / 60000);
      return NextResponse.json(
        { error: `Too many registration requests. Please try again in ${minutesLeft} minute(s).` },
        { status: 429 }
      );
    }

    const body = await req.json();
    const { name, identifier, password, languageTrack } = body;

    const validTrack = ['korean', 'japanese', 'both'].includes(languageTrack) ? languageTrack : null;
    if (!validTrack) {
      return NextResponse.json(
        { error: 'Please select your study course (Korean or Japanese).' },
        { status: 400 }
      );
    }

    if (!name || !name.trim()) {
      return NextResponse.json(
        { error: 'Please enter your full name.' },
        { status: 400 }
      );
    }

    if (!identifier || !identifier.trim()) {
      return NextResponse.json(
        { error: 'Please enter your Gmail address as your User ID.' },
        { status: 400 }
      );
    }

    const cleanInput = identifier.trim();
    const isGmail = /^[^\s@]+@gmail\.com$/i.test(cleanInput);
    if (!isGmail) {
      return NextResponse.json(
        { error: 'Please enter a valid Gmail address (e.g. example@gmail.com) as your User ID.' },
        { status: 400 }
      );
    }

    if (!password || password.length < 4) {
      return NextResponse.json(
        { error: 'Password must be at least 4 characters long.' },
        { status: 400 }
      );
    }

    const usernameClean = cleanInput.toLowerCase();

    // Check if account already exists
    const existingUser = await prisma.user.findFirst({
      where: {
        OR: [
          { username: usernameClean },
          { username: cleanInput }
        ]
      }
    });

    if (existingUser) {
      recordFailedAttempt(rateLimitKey);
      return NextResponse.json(
        {
          error: 'An account with this phone or email already exists. Please switch to the Sign In tab.',
          alreadyExists: true
        },
        { status: 409 }
      );
    }

    // Ensure open institute with free materials exists
    const openInst = await getOrCreateOpenInstitute(validTrack);

    // Hash password
    const passwordHash = await hashPassword(password);

    // Create the student user account
    const user = await prisma.user.create({
      data: {
        username: usernameClean,
        passwordHash,
        role: 'student',
        name: name.trim(),
        phone: null,
        batch: validTrack === 'japanese' ? 'Japanese Student' : validTrack === 'korean' ? 'Korean Student' : 'Free Student Access',
        status: 'Active',
        language: validTrack,
        instituteId: openInst?.id || null
      },
      include: {
        institute: true
      }
    });

    const tokenPayload = {
      id: user.id,
      username: user.username,
      name: user.name,
      role: 'student',
      phone: user.phone || null,
      batch: user.batch || 'Free Student Access',
      studentPackage: 'Free Student Access',
      expiryDate: null,
      accountValidity: 'Lifetime',
      instituteId: user.instituteId,
      instituteName: user.institute?.name || (validTrack === 'japanese' ? 'ExamJK Japanese Academy' : validTrack === 'korean' ? 'ExamJK Korean Academy' : 'ExamJK Open Academy'),
      instituteLanguage: validTrack,
      isFreeStudent: true
    };

    const token = await signToken(tokenPayload);

    const response = NextResponse.json({
      success: true,
      token,
      message: 'Account created successfully! Free student access granted.',
      user: tokenPayload
    });

    const isHttps =
      req.headers.get('x-forwarded-proto') === 'https' ||
      req.nextUrl?.protocol === 'https:' ||
      (typeof req.url === 'string' && req.url.startsWith('https:'));

    const cookieOptions = {
      secure: isHttps,
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 30, // 30 days
      path: '/'
    };

    response.cookies.set('sigma_session', token, {
      ...cookieOptions,
      httpOnly: true
    });

    response.cookies.set('sigma_token', token, {
      ...cookieOptions,
      httpOnly: false
    });

    return response;
  } catch (err) {
    console.error('Registration error:', err);
    return NextResponse.json(
      { error: 'Registration failed due to a server error. Please try again.' },
      { status: 500 }
    );
  }
}
