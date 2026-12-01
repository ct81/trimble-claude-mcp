import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const page = readFileSync(new URL('../pages/login/testmain.html', import.meta.url), 'utf8');
const script = page.match(/<script>([\s\S]*?)<\/script>/)[1];

function createHarness(options = {}) {
    const token = { accessToken: 'test-token', expiresAt: Date.now() + 3600000, email: 'user@example.com',
        scopes: ['https://www.googleapis.com/auth/calendar.events.readonly', 'https://www.googleapis.com/auth/drive.metadata.readonly'] };
    const session = new Map([['oauth_google_token_v1', JSON.stringify(token)], ['oauth_pending_v1', '{}'],
        ['username', 'User'], ['unrelated', 'keep']]);
    const local = new Map([
        ['oauth_demo_session_v1', JSON.stringify({ email: token.email, userId: 'user', provider: 'google', at: Date.now() })],
        ['oauth_demo_users_v1', JSON.stringify({ user: { id: 'user', email: token.email, name: 'User', provider: 'google' } })]
    ]);
    if (options.noSession) local.delete('oauth_demo_session_v1');
    if (options.badSession) local.set('oauth_demo_session_v1', options.badSession);
    if (options.noToken) session.delete('oauth_google_token_v1');
    const storage = values => ({
        getItem: key => values.get(key) ?? null,
        removeItem: key => values.delete(key)
    });
    const elements = Object.fromEntries(['gmail-status', 'gmail-messages', 'read-gmail', 'outlook-status', 'outlook-messages', 'read-outlook', 'userName', 'account-name', 'account-email', 'account-gender', 'signed-in-provider', 'gmail-section', 'outlook-section', 'google-workspace-section',
        'calendar-status', 'calendar-items', 'read-calendar', 'sheets-status', 'sheets-items', 'read-sheets', 'docs-status', 'docs-items', 'read-docs'].map(id =>
        [id, { children: [], replaceChildren() { this.children = []; },
            appendChild(child) { this.children.push(child); }, addEventListener() {} }]));
    const calls = [];
    const logs = [];
    const events = {};
    const context = vm.createContext({
        sessionStorage: storage(session), localStorage: storage(local),
        URLSearchParams,
        document: { body: { hidden: true }, getElementById: id => elements[id], createElement: () => ({
            children: [], appendChild(child) { this.children.push(child); }
        }) },
        window: { location: { replace(url) { this.href = url; } }, addEventListener: (name, callback) => { events[name] = callback; } },
        console: { error() {}, log: (...args) => logs.push(args) },
        fetch: async (url, options) => {
            calls.push({ url, options });
            return { ok: true, json: async () => url.includes('maxResults')
                ? { messages: [{ id: 'one' }] }
                : { payload: { headers: [{ name: 'Subject', value: '<b>Subject</b>' }, { name: 'From', value: 'Sender' }] } } };
        }
    });
    vm.runInContext(script, context);
    return { context, token, session, local, elements, calls, logs, events };
}

test('dashboard reads Gmail only on demand with a bearer token and renders text safely', async () => {
    const harness = createHarness();
    assert.equal(harness.calls.length, 0);
    await harness.context.readGmail();
    assert.equal(harness.calls.length, 2);
    assert.match(harness.calls[0].url, /maxResults=5&labelIds=INBOX/);
    assert.equal(harness.calls[0].options.headers.Authorization, 'Bearer test-token');
    assert.equal(harness.elements['gmail-messages'].children[0].textContent, '<b>Subject</b> — Sender');
    assert.equal(harness.elements['read-gmail'].disabled, false);
});

test('dashboard shows the signed-in name and email after the sign-out button', () => {
    const harness = createHarness();
    assert.equal(harness.elements['account-name'].textContent, 'User');
    assert.equal(harness.elements['account-email'].textContent, 'user@example.com');
    assert.match(page, /Sign Out<\/button>\s*<div class="navbar-user">/);
    assert.equal(harness.logs[0][1].email, 'user@example.com');
    assert.equal(harness.logs[1][1].accessToken, undefined);
});

test('dashboard renders Google gender as text, reports unavailable data and clears it on sign-out', () => {
    const harness = createHarness();
    for (const [metadata, expected] of [
        [{ gender: '<b>Custom</b>' }, '<b>Custom</b>'],
        [{ genderStatus: 'Not shared by Google' }, 'Not shared by Google'],
        [{ genderStatus: 'Could not load Google gender.' }, 'Could not load Google gender.']
    ]) {
        harness.session.set('oauth_google_token_v1', JSON.stringify({ ...harness.token, ...metadata }));
        harness.context.checkLogin();
        assert.equal(harness.elements['account-gender'].textContent, expected);
    }
    harness.context.logout();
    assert.equal(harness.elements['account-gender'].textContent, '');
});

test('Outlook inbox uses the Microsoft token and clears it on sign-out', async () => {
    const harness = createHarness();
    const account = { id: 'outlook-user', provider: 'microsoft', name: 'Outlook User', email: 'user@example.com' };
    harness.local.set('oauth_demo_users_v1', JSON.stringify({ account }));
    harness.local.set('oauth_demo_session_v1', JSON.stringify({
        userId: account.id, provider: account.provider, email: account.email, at: Date.now()
    }));
    harness.session.set('oauth_outlook_token_v1', JSON.stringify(harness.token));
    harness.context.checkLogin();
    assert.equal(harness.elements['account-name'].textContent, 'Outlook User');
    assert.equal(harness.elements['read-outlook'].disabled, false);
    assert.equal(harness.elements['gmail-section'].hidden, true);
    assert.equal(harness.elements['outlook-section'].hidden, false);
    assert.match(harness.elements['signed-in-provider'].textContent, /Outlook/);
    assert.equal(harness.elements['account-gender'].textContent, 'Not provided by Outlook');
    assert.equal(harness.logs.at(-1)[0], 'Outlook token metadata:');
    assert.equal(harness.logs.at(-1)[1].accessToken, undefined);
    harness.context.fetch = async (url, options) => {
        assert.match(url, /^https:\/\/graph.microsoft.com\/v1.0\/me\/mailFolders\/inbox\/messages/);
        assert.equal(options.headers.Authorization, 'Bearer test-token');
        return { ok: true, json: async () => ({ value: [
            { subject: '<b>Mail</b>', from: { emailAddress: { address: 'sender@example.com' } } }
        ] }) };
    };
    await harness.context.readOutlook();
    assert.equal(harness.elements['outlook-messages'].children[0].textContent, '<b>Mail</b> — sender@example.com');
    harness.context.logout();
    assert.equal(harness.session.has('oauth_outlook_token_v1'), false);
});

test('dashboard blocks missing, malformed, and unmatched sessions and missing Google tokens', () => {
    for (const options of [
        { noSession: true }, { badSession: '{broken' },
        { badSession: JSON.stringify({ email: 'user@example.com', userId: 'other', provider: 'google', at: Date.now() }) },
        { noToken: true }
    ]) {
        const harness = createHarness(options);
        assert.equal(harness.context.document.body.hidden, true);
        assert.equal(harness.context.window.location.href, 'login.html');
        assert.equal(harness.local.has('oauth_demo_session_v1'), false);
    }
});

test('restoring a cached dashboard or signing out in another tab rechecks authentication', () => {
    for (const event of ['pageshow', 'storage']) {
        const harness = createHarness();
        assert.equal(harness.context.document.body.hidden, false);
        harness.local.delete('oauth_demo_session_v1');
        harness.events[event]({ key: 'oauth_demo_session_v1' });
        assert.equal(harness.context.document.body.hidden, true);
        assert.equal(harness.context.window.location.href, 'login.html');
        assert.equal(harness.session.has('oauth_google_token_v1'), false);
    }
});

test('expired and wrong-account tokens are removed without contacting Gmail', async () => {
    for (const change of [{ expiresAt: 1 }, { email: 'another@example.com' }]) {
        const harness = createHarness();
        harness.session.set('oauth_google_token_v1', JSON.stringify({ ...harness.token, ...change }));
        await harness.context.readGmail();
        assert.equal(harness.calls.length, 0);
        assert.equal(harness.session.has('oauth_google_token_v1'), false);
        assert.match(harness.elements['gmail-status'].textContent, /Sign in again/);
    }
});

test('Gmail rejection reports errors and sign-out clears login information but keeps saved accounts', async () => {
    const harness = createHarness();
    harness.context.fetch = async () => ({ ok: false, status: 401 });
    await harness.context.readGmail();
    assert.match(harness.elements['gmail-status'].textContent, /expired/);
    assert.equal(harness.session.has('oauth_google_token_v1'), false);
    harness.context.logout();
    assert.equal(harness.local.has('oauth_demo_session_v1'), false);
    assert.equal(harness.local.has('oauth_demo_users_v1'), true);
    assert.equal(harness.session.has('oauth_pending_v1'), false);
    assert.equal(harness.session.has('username'), false);
    assert.equal(harness.elements['account-name'].textContent, '');
    assert.equal(harness.elements['account-email'].textContent, '');
    assert.equal(harness.elements['gmail-status'].textContent, '');
    assert.equal(harness.session.get('unrelated'), 'keep');
    assert.equal(harness.context.window.location.href, 'login.html');
});

test('Gmail 403 errors show the provider reason and the corresponding remediation', async () => {
    for (const [reason, guidance] of [
        ['SERVICE_DISABLED', /project that owns your OAuth client ID/],
        ['insufficientPermissions', /grant the gmail.readonly permission/],
        ['domainPolicy', /Workspace administrator/],
        ['forbidden', /account restrictions/]
    ]) {
        const harness = createHarness();
        harness.context.fetch = async () => ({
            ok: false, status: 403,
            headers: { get: () => 'application/json; charset=UTF-8' },
            json: async () => ({ error: {
                message: 'Provider explanation',
                errors: [{ reason }],
                details: [{ reason }]
            } })
        });
        await harness.context.readGmail();
        const message = harness.elements['gmail-status'].textContent;
        assert.match(message, /HTTP 403.*Provider explanation/);
        assert.ok(message.includes(reason));
        assert.match(message, guidance);
        assert.equal(harness.elements['read-gmail'].disabled, false);
        assert.equal(harness.session.has('oauth_google_token_v1'), true);
    }
});

test('Google Workspace lists upcoming events and recent Sheets and Docs on demand', async () => {
    const harness = createHarness();
    assert.equal(harness.elements['google-workspace-section'].hidden, false);
    assert.equal(harness.calls.length, 0);
    const calls = [];
    harness.context.fetch = async (url, options) => {
        calls.push({ url: new URL(url), options });
        const isCalendar = url.includes('/calendar/v3/');
        return { ok: true, json: async () => isCalendar
            ? { items: [{ summary: '<Meeting>', start: { dateTime: '2026-12-01T10:00:00+08:00' } }] }
            : { files: [{ id: 'file_123', name: '<Private title>' }] } };
    };
    for (const kind of ['calendar', 'sheets', 'docs']) await harness.context.readGoogleWorkspace(kind);
    assert.equal(calls.length, 3);
    assert.ok(calls.every(call => call.options.headers.Authorization === 'Bearer test-token'));
    assert.equal(calls[0].url.searchParams.get('maxResults'), '5');
    assert.equal(calls[0].url.searchParams.get('singleEvents'), 'true');
    assert.equal(calls[1].url.searchParams.get('q'), "mimeType = 'application/vnd.google-apps.spreadsheet' and trashed = false");
    assert.equal(calls[2].url.searchParams.get('q'), "mimeType = 'application/vnd.google-apps.document' and trashed = false");
    assert.equal(harness.elements['calendar-items'].children[0].textContent, '<Meeting> — 2026-12-01T10:00:00+08:00');
    for (const [kind, path] of [['sheets', 'spreadsheets'], ['docs', 'document']]) {
        const link = harness.elements[`${kind}-items`].children[0].children[0];
        assert.equal(link.textContent, '<Private title>');
        assert.equal(link.href, `https://docs.google.com/${path}/d/file_123/edit`);
        assert.equal(link.rel, 'noopener noreferrer');
    }
});

test('missing Workspace permissions and Google errors are visible without breaking Gmail', async () => {
    const harness = createHarness();
    harness.session.set('oauth_google_token_v1', JSON.stringify({ ...harness.token, scopes: [] }));
    harness.context.checkLogin();
    assert.equal(harness.elements['read-gmail'].disabled, false);
    assert.equal(harness.elements['read-calendar'].disabled, true);
    assert.match(harness.elements['calendar-status'].textContent, /Sign in again/);
    await harness.context.readGoogleWorkspace('sheets');
    assert.equal(harness.calls.length, 0);
    assert.match(harness.elements['sheets-status'].textContent, /Permission not granted/);

    harness.session.set('oauth_google_token_v1', JSON.stringify(harness.token));
    harness.context.checkLogin();
    assert.equal(harness.elements['read-calendar'].disabled, false);
    assert.match(harness.elements['calendar-status'].textContent, /Click the button/);
    harness.context.fetch = async () => ({
        ok: false, status: 403, headers: { get: () => 'application/json' },
        json: async () => ({ error: { message: 'Access denied' } })
    });
    await harness.context.readGoogleWorkspace('calendar');
    assert.match(harness.elements['calendar-status'].textContent, /HTTP 403.*Access denied.*Google Calendar API/);
    assert.equal(harness.elements['read-calendar'].disabled, false);
    assert.equal(harness.session.has('oauth_google_token_v1'), true);

    harness.context.fetch = async () => ({ ok: false, status: 401 });
    await harness.context.readGoogleWorkspace('docs');
    assert.match(harness.elements['docs-status'].textContent, /expired/);
    assert.equal(harness.session.has('oauth_google_token_v1'), false);
    assert.equal(harness.elements['read-docs'].disabled, true);
});

test('Google Workspace ignores responses after logout and rejects unsafe file IDs', async () => {
    const harness = createHarness();
    harness.context.fetch = async () => ({ ok: true, json: async () => ({ files: [{ id: '../unsafe', name: 'File' }] }) });
    await harness.context.readGoogleWorkspace('docs');
    assert.match(harness.elements['docs-status'].textContent, /invalid file ID/);
    assert.equal(harness.elements['docs-items'].children.length, 0);

    let resolve;
    harness.context.fetch = () => new Promise(done => { resolve = done; });
    const loading = harness.context.readGoogleWorkspace('sheets');
    harness.context.logout();
    resolve({ ok: true, json: async () => ({ files: [{ id: 'safe', name: 'Private' }] }) });
    await loading;
    assert.equal(harness.elements['sheets-items'].children.length, 0);
    assert.equal(harness.elements['sheets-status'].textContent, '');
    assert.equal(harness.context.document.body.hidden, true);
});
