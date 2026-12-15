import { NextResponse, type NextRequest } from 'next/server';
import { AUTH_COOKIE, authEnabled, checkPassword, sessionToken } from '@/lib/auth';
import { allow } from '@/lib/ratelimit';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  if (!authEnabled()) {
    return NextResponse.json({ ok: true, locked: false });
  }

  const ip =
    req.headers.get('x-real-ip') ||
    req.headers.get('x-vercel-forwarded-for') ||
    (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() ||
    'local';
  if (!allow(`login:${ip}`, 10, 60_000)) {
    return NextResponse.json({ ok: false, error: 'Too many attempts — wait a minute.' }, { status: 429 });
  }

  let body: { password?: string } = {};
  try {
    body = (await req.json()) as { password?: string };
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid request' }, { status: 400 });
  }

  if (!body.password || !checkPassword(body.password)) {
    await new Promise((r) => setTimeout(r, 350));
    return NextResponse.json({ ok: false, error: 'Incorrect password.' }, { status: 401 });
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.set(AUTH_COOKIE, sessionToken(body.password), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  });
  return res;
}
