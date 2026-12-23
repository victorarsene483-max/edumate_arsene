import express from 'express';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import pool from '../config/database.js';

const router = express.Router();

const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI, CLIENT_ORIGIN } = process.env;

const STATE_COOKIE = 'g_state';
const cookieOpts = {
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  maxAge: 10 * 60 * 1000,
  path: '/api/auth/google',
};

function readCookie(req, name) {
  const found = (req.headers.cookie || '')
    .split(';')
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${name}=`));
  return found ? decodeURIComponent(found.slice(name.length + 1)) : null;
}

const fail = (res, code) => { console.error('Google fail:', code, 'cookie:', Boolean(readCookie(res.req, STATE_COOKIE)), 'error:', res.req.query.error); res.redirect(`${CLIENT_ORIGIN}/#google_error=${code}`); };

// Finds the user by email (case-insensitive), or creates one with no password.
// Links google_id to an existing email account. Refuses if that email is already linked to a different Google account.
async function findOrCreateUser({ email, name, googleId }) {
  const select = () =>
    pool.query(
      `SELECT id, name, email, google_id FROM users WHERE lower(email) = lower($1)`,
      [email]
    );

  let { rows } = await select();

  if (!rows[0]) {
    await pool.query(
      `INSERT INTO users (name, email, google_id)
       VALUES ($1, $2, $3)
       ON CONFLICT (lower(email)) DO NOTHING`,
      [name, email, googleId]
    );
    ({ rows } = await select()); // also covers two sign-ins racing each other
  }

  const user = rows[0];
  if (!user) throw new Error('Could not create user');

  if (!user.google_id) {
    await pool.query(`UPDATE users SET google_id = $1 WHERE id = $2`, [googleId, user.id]);
  } else if (user.google_id !== googleId) {
    throw new Error('Email is linked to a different Google account');
  }

  return user;
}

// Step 1: send the user to Google
router.get('/', (req, res) => {
  const state = crypto.randomBytes(16).toString('hex');
  res.cookie(STATE_COOKIE, state, cookieOpts);

  const params = new URLSearchParams({
    client_id: GOOGLE_CLIENT_ID,
    redirect_uri: GOOGLE_REDIRECT_URI,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    prompt: 'select_account',
  });
  res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params}`);
});

// Step 2: Google sends the user back here
router.get('/callback', async (req, res) => {
  try {
    const { code, state, error } = req.query;
    if (error) return fail(res, error === 'access_denied' ? 'google_cancelled' : 'google_failed');

    // CSRF check
    const saved = readCookie(req, STATE_COOKIE);
    res.clearCookie(STATE_COOKIE, { path: cookieOpts.path });
    if (!code || !state || !saved || state !== saved) return fail(res, 'google_failed');

    // Exchange the code for an access token
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: GOOGLE_CLIENT_ID,
        client_secret: GOOGLE_CLIENT_SECRET,
        redirect_uri: GOOGLE_REDIRECT_URI,
        grant_type: 'authorization_code',
      }),
    });
    if (!tokenRes.ok) {
  console.error('Token exchange failed:', tokenRes.status, await tokenRes.text());
  return fail(res, 'google_failed');
}
    const { access_token } = await tokenRes.json();

    // Get the profile
    const profileRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { Authorization: `Bearer ${access_token}` },
    });
    if (!profileRes.ok) return fail(res, 'google_failed');
    const profile = await profileRes.json();

    // Never trust an unverified email
    if (!profile.email || !profile.email_verified) return fail(res, 'google_unverified');

    const user = await findOrCreateUser({
      email: profile.email.trim().toLowerCase(),
      name: (profile.name || profile.email.split('@')[0]).trim(),
      googleId: profile.sub,
    });

    // Same token format as authController.login
    const token = jwt.sign({ id: user.id }, process.env.JWT_SECRET, { expiresIn: '24h' });

    // The hash part of a URL is never sent to servers or written to access logs
    res.redirect(`${CLIENT_ORIGIN}/#google_token=${encodeURIComponent(token)}`);
  } catch (err) {
    console.error('Google auth error:', err);
    fail(res, 'google_failed');
  }
});

export default router;
