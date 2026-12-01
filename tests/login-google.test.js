import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const page = readFileSync(new URL('../pages/login/login.html', import.meta.url), 'utf8');
const tokenResponse = {
    access_token: 'test-token', expires_in: 3600,
    scope: 'openid email profile https://www.googleapis.com/auth/gmail.readonly https://www.googleapis.com/auth/calendar.events.readonly https://www.googleapis.com/auth/drive.metadata.readonly'
};
const start = page.indexOf('  function signInWithGoogle()');
const end = page.indexOf('  /* ═══════════════ OAUTH CALLBACK', start);
assert.ok(start >= 0 && end > start);

test('Google login requests only the read-only Workspace scopes', () => {
    const config = page.slice(page.indexOf('    google: {'), page.indexOf('    facebook: {'));
    assert.match(config, /https:\/\/www\.googleapis\.com\/auth\/calendar\.events\.readonly/);
    assert.match(config, /https:\/\/www\.googleapis\.com\/auth\/drive\.metadata\.readonly/);
    assert.match(config, /https:\/\/www\.googleapis\.com\/auth\/user\.gender\.read/);
    assert.doesNotMatch(config, /auth\/(?:calendar|drive|spreadsheets|documents)['"]/);
});

test('login redirects only for registered emails and clears sessions on rejection or lookup errors', async () => {
    const start = page.indexOf('  async function renderApp(user)');
    const end = page.indexOf('  function signOut()', start);
    assert.ok(start >= 0 && end > start);
    const redirects = [];
    const logs = [];
    let requests = 0;
    let responseBody = { alreadyRegistered: true };
    let responseOK = true;
    let cleared = 0;
    const messages = [];
    let signedOut = false;
    const context = vm.createContext({
        URL,
        AbortSignal,
        console: { log: (...args) => logs.push(args), error() {} },
        fetch: async (url, options) => {
            requests++;
            assert.equal(url, 'https://trimble-claude-mcp-g86i.onrender.com/api/login/register');
            assert.deepEqual(JSON.parse(options.body), { email: 'user@example.com' });
            return { ok: responseOK, headers: { get: () => 'application/json' }, json: async () => responseBody };
        },
        clearSession: () => { cleared++; },
        showMsg: message => messages.push(message),
        readJSON: JSON.parse,
        GOOGLE_TOKEN_KEY: 'oauth_google_token_v1',
        OUTLOOK_TOKEN_KEY: 'oauth_outlook_token_v1',
        sessionStorage: { getItem: key => JSON.stringify({ accessToken: key === 'oauth_outlook_token_v1' ? 'outlook-token' : 'secret-token', expiresAt: 123 }) },
        location: {
            href: 'https://example.com/trimble-claude-mcp/pages/login/login.html?code=example',
            replace: url => redirects.push(url)
        },
        signOut() { signedOut = true; }
    });
    vm.runInContext(page.slice(start, end), context);
    await context.renderApp(null);
    assert.equal(signedOut, true);
    assert.deepEqual(redirects, []);
    assert.equal(await context.renderApp({ email: 'user@example.com', provider: 'google', hash: 'private-hash', salt: 'private-salt' }), true);
    assert.deepEqual(redirects, ['https://example.com/trimble-claude-mcp/pages/login/testmain.html']);
    assert.equal(logs[1][1].accessToken, undefined);
    assert.doesNotMatch(JSON.stringify(logs), /private-hash|private-salt/);
    assert.equal(requests, 1);
    assert.equal(logs[1][0], 'Google token metadata:');
    await context.renderApp({ email: 'user@example.com', provider: 'microsoft' });
    assert.equal(logs.at(-1)[0], 'Outlook token metadata:');
    assert.equal(logs.at(-1)[1].accessToken, undefined);
    responseBody = { alreadyRegistered: false };
    assert.equal(await context.renderApp({ email: 'user@example.com' }), false);
    assert.match(messages.at(-1), /not registered/);
    responseOK = false;
    responseBody = { error: 'Registry unavailable' };
    assert.equal(await context.renderApp({ email: 'user@example.com' }), false);
    assert.equal(messages.at(-1), 'Registry unavailable');
    responseOK = true;
    responseBody = {};
    assert.equal(await context.renderApp({ email: 'user@example.com' }), false);
    assert.match(messages.at(-1), /invalid registration response/);
    assert.equal(cleared, 3);
    assert.equal(redirects.length, 2);
});

function createHarness() {
    let options;
    let requested;
    const messages = [];
    const sessions = [];
    const profiles = [];
    const storedTokens = new Map();
    let hidden = 0;
    const context = vm.createContext({
        window: { google: { accounts: { oauth2: {
            initTokenClient(config) {
                options = config;
                return { requestAccessToken(config) { requested = config; } };
            }
        } } } },
        CONFIG: { google: { clientId: 'test-client', scopes: tokenResponse.scope.split(' ') } },
        googleSignInRequest: 0,
        GOOGLE_TOKEN_KEY: 'oauth_google_token_v1',
        sessionStorage: { setItem: (key, value) => storedTokens.set(key, JSON.parse(value)) },
        clearMsg() {},
        showConnecting() {},
        hideConnecting() { hidden++; },
        showMsg: (message, type) => messages.push({ message, type }),
        fetchProfile: async (provider, token) => {
            profiles.push({ provider, token });
            return { id: 'user', email: 'user@example.com', name: 'User', gender: 'Female' };
        },
        upsertUser: profile => profile,
        setSession: user => sessions.push(user.email),
        renderApp() { return true; }
    });
    vm.runInContext(page.slice(start, end), context);
    return { context, messages, sessions, profiles, storedTokens, get options() { return options; },
        get requested() { return requested; }, get hidden() { return hidden; } };
}

test('Google uses the token popup and signs in without an authorization-code exchange', async () => {
    const harness = createHarness();
    await harness.context.signInWith('google');
    assert.equal(harness.options.client_id, 'test-client');
    assert.equal(harness.options.scope, tokenResponse.scope);
    assert.equal(harness.requested.prompt, 'select_account');
    await harness.options.callback(tokenResponse);
    assert.deepEqual(harness.profiles, [{ provider: 'google', token: 'test-token' }]);
    assert.deepEqual(harness.sessions, ['user@example.com']);
    assert.equal(harness.hidden, 1);
    assert.equal(harness.messages.at(-1).type, 'ok');
    const token = harness.storedTokens.get('oauth_google_token_v1');
    assert.equal(token.accessToken, 'test-token');
    assert.equal(token.email, 'user@example.com');
    assert.equal(token.gender, 'Female');
    assert.deepEqual(Array.from(token.scopes), tokenResponse.scope.split(' '));
    assert.ok(token.expiresAt > Date.now() && token.expiresAt <= Date.now() + 3600000);
});

test('Google profile fetch reads People API gender and reports optional lookup failures without blocking login', async () => {
    const profileStart = page.indexOf('  async function fetchProfile(');
    const profileEnd = page.indexOf('  /* ═══════════════ SOCIAL SIGN-IN', profileStart);
    for (const [response, expectedGender, expectedStatus] of [
        [{ ok: true, json: async () => ({ genders: [
            { value: 'other' }, { formattedValue: 'Female', metadata: { primary: true } }
        ] }) }, 'Female', null],
        [{ ok: true, json: async () => ({}) }, null, /Not shared/],
        [{ ok: false, status: 403 }, null, /allow gender access/],
        [null, null, /Check your connection/]
    ]) {
        const context = vm.createContext({
            fetch: async (url, options) => {
                assert.equal(options.headers.Authorization, 'Bearer token');
                if (url.includes('userinfo')) return { ok: true, json: async () => ({ sub: 'id', email: 'USER@example.com' }) };
                assert.equal(url, 'https://people.googleapis.com/v1/people/me?personFields=genders');
                if (!response) throw new Error('Offline');
                return response;
            }
        });
        vm.runInContext(page.slice(profileStart, profileEnd), context);
        const profile = await context.fetchProfile('google', 'token');
        assert.equal(profile.email, 'user@example.com');
        assert.equal(profile.gender, expectedGender);
        if (expectedStatus) assert.match(profile.genderStatus, expectedStatus);
    }
});

test('missing Google library and popup failures are shown explicitly', async () => {
    const harness = createHarness();
    harness.context.window.google = undefined;
    await harness.context.signInWith('google');
    assert.match(harness.messages.at(-1).message, /could not load/);

    const popup = createHarness();
    await popup.context.signInWith('google');
    popup.options.error_callback({ type: 'popup_failed_to_open' });
    assert.match(popup.messages.at(-1).message, /blocked/);
    assert.equal(popup.hidden, 1);
});

test('denied permissions or missing profile email do not create a session', async () => {
    const harness = createHarness();
    await harness.context.signInWith('google');
    await harness.options.callback({ error: 'access_denied' });
    assert.equal(harness.messages.at(-1).message, 'access_denied');
    harness.context.fetchProfile = async () => ({ id: 'user', email: '' });
    await harness.options.callback(tokenResponse);
    assert.match(harness.messages.at(-1).message, /email address/);
    assert.deepEqual(harness.sessions, []);
});

test('cancelled and superseded Google requests cannot complete sign-in', async () => {
    const harness = createHarness();
    await harness.context.signInWith('google');
    const oldCallback = harness.options.callback;
    await harness.context.signInWith('google');
    await oldCallback(tokenResponse);
    assert.deepEqual(harness.profiles, []);

    harness.context.fetchProfile = async () => {
        harness.context.googleSignInRequest++;
        return { id: 'user', email: 'user@example.com' };
    };
    await harness.options.callback(tokenResponse);
    assert.deepEqual(harness.sessions, []);
    assert.equal(harness.storedTokens.size, 0);
});

test('Gmail permission and valid token expiry are required before storing a token', async () => {
    const harness = createHarness();
    await harness.context.signInWith('google');
    await harness.options.callback({ ...tokenResponse, scope: 'openid email profile' });
    assert.match(harness.messages.at(-1).message, /permission was not granted/);
    await harness.options.callback({ ...tokenResponse, expires_in: undefined });
    assert.match(harness.messages.at(-1).message, /invalid token expiration/);
    assert.equal(harness.storedTokens.size, 0);
    assert.deepEqual(harness.sessions, []);
});

test('restoring a Google login without a current-tab Gmail token stays on login for reconnection', async () => {
    const start = page.indexOf('  (async function boot()');
    const end = page.indexOf('  })();', start) + '  })();'.length;
    assert.ok(start >= 0 && end > start);
    for (const token of [null, { accessToken: 'expired', email: 'user@example.com', expiresAt: 1 }]) {
        let cleared = false;
        let redirected = false;
        const messages = [];
        const user = { id: 'user', email: 'user@example.com', provider: 'google' };
        const context = vm.createContext({
            location: { protocol: 'https:' },
            window: {},
            renderSetup() {}, setMode() {},
            handleCallbackIfPresent: async () => false,
            getSession: () => ({ email: user.email, userId: user.id, provider: user.provider, at: Date.now() }),
            getUsers: () => ({ user }),
            GOOGLE_TOKEN_KEY: 'oauth_google_token_v1',
            sessionStorage: { getItem: () => JSON.stringify(token) },
            readJSON: JSON.parse,
            clearSession() { cleared = true; },
            renderApp() { redirected = true; },
            showMsg: message => messages.push(message)
        });
        await vm.runInContext(page.slice(start, end), context);
        assert.equal(cleared, true);
        assert.equal(redirected, false);
        assert.match(messages[0], /Sign in with Google again/);
    }
});
