import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const page = readFileSync(new URL('../pages/workflowBuilder.html', import.meta.url), 'utf8');
const start = page.indexOf('/* Google import services */');
const end = page.indexOf('const settingsModal =', start);
assert.ok(start >= 0 && end > start);

function harness() {
    const calls = [], clients = [];
    let responseOverrides = {}, profile = 'user@example.com';
    const oauth2 = {
        initTokenClient(config) {
            clients.push(config);
            return { requestAccessToken(options) {
                calls.push({ kind: 'auth', options });
                config.callback({ access_token: 'test-token', expires_in: 3600, scope: config.scope, ...responseOverrides });
            } };
        }
    };
    const context = vm.createContext({
        URLSearchParams, TextDecoder, Uint8Array, atob,
        Option: class { constructor(text, value) { this.textContent = text; this.value = value; } },
        window: { google: { accounts: { oauth2 } } }, google: { accounts: { oauth2 } },
        settings: {}, nodes: [], document: {}, location: { origin: 'https://example.test' },
        fetch: async (url, options) => {
            calls.push({ kind: 'fetch', url: String(url), options });
            if (String(url).includes('userinfo')) return { ok: true, json: async () => ({ email: profile }) };
            if (String(url).includes('/drive/v3/files')) return { ok: true, json: async () => ({ files: [{ id: 'file-1', name: 'Test file' }] }) };
            if (String(url).includes('/values/')) return { ok: true, json: async () => ({ values: [['Name'], ['Ada']] }) };
            if (String(url).includes('sheets.googleapis.com')) return { ok: true, json: async () => ({ sheets: [{ properties: { title: 'Sheet 1' } }] }) };
            if (String(url).includes('docs.googleapis.com')) return { ok: true, json: async () => ({
                title: 'Test document', tabs: [{ documentTab: { body: { content: [
                    { paragraph: { elements: [{ textRun: { content: 'Hello\n' } }] } },
                    { table: { tableRows: [{ tableCells: [{ content: [{ paragraph: { elements: [{ textRun: { content: 'Table' } }] } }] }] }] } }
                ] } } }]
            }) };
            if (String(url).includes('/messages?')) return { ok: true, json: async () => ({ messages: [{ id: 'msg-1' }] }) };
            if (String(url).includes('/messages/')) return { ok: true, json: async () => ({
                id: 'msg-1', snippet: 'Snippet', payload: { headers: [{ name: 'Subject', value: 'Hello' }, { name: 'From', value: 'sender@example.test' }],
                    parts: [{ mimeType: 'text/plain', body: { data: Buffer.from('Hello 🌍').toString('base64url') } }] }
            }) };
            if (String(url).includes('/calendar/')) return { ok: true, json: async () => ({
                items: [{ id: 'event-1', summary: 'Meeting', start: { date: '2026-12-01' }, end: { date: '2026-12-02' } }]
            }) };
            throw new Error('Unexpected request: ' + url);
        }
    });
    vm.runInContext(page.slice(start, end), context);
    return {
        context, calls, clients,
        run: code => vm.runInContext(code, context),
        override: value => { responseOverrides = value; },
        setProfile: value => { profile = value; }
    };
}

test('Google import nodes use user-selected accounts and the required read-only scopes', async () => {
    const h = harness();
    await assert.rejects(h.run('ensureGoogleToken(false, false, GOOGLE_IMPORT_SCOPES.google_sheet)'), /Connect Google/);
    assert.equal(h.clients.length, 0, 'Running a workflow must not open a surprise popup');
    await h.run('ensureGoogleToken(true, false, GOOGLE_IMPORT_SCOPES.google_sheet)');
    assert.equal(h.clients[0].client_id, '686880889717-2nkselb4gkoatahntg5pu9ojcnt6sfmb.apps.googleusercontent.com');
    assert.equal(h.calls[0].options.prompt, 'select_account');
    const scopes = h.clients[0].scope.split(' ');
    for (const scope of ['openid', 'email', 'profile', 'gmail.readonly', 'calendar.events.readonly', 'drive.metadata.readonly', 'spreadsheets.readonly']) {
        assert.ok(scopes.some(value => value === scope || value.endsWith('/' + scope)), scope);
    }
    assert.ok(!scopes.includes('https://www.googleapis.com/auth/drive.readonly'));
    assert.equal(h.run('googleAuth.email'), 'user@example.com');
    await h.run('ensureGoogleToken(true, false, GOOGLE_IMPORT_SCOPES.google_doc)');
    assert.match(h.clients[1].scope, /documents\.readonly/);
    h.setProfile('second@example.com');
    await h.run('ensureGoogleToken(true, true, GOOGLE_IMPORT_SCOPES.google_calendar)');
    assert.equal(h.run('googleAuth.email'), 'second@example.com');
});

test('Google imports provide usable Sheets, Docs, Gmail and Calendar data', async () => {
    const h = harness();
    await h.run('ensureGoogleToken(true, false, GOOGLE_IMPORT_SCOPES.google_sheet)');
    assert.deepEqual(JSON.parse(JSON.stringify(await h.run('listGoogleSpreadsheets("")'))), [{ id: 'file-1', name: 'Test file' }]);
    assert.deepEqual(JSON.parse(JSON.stringify(await h.run('listGoogleSheetTitles("file-1")'))), ['Sheet 1']);
    assert.deepEqual(JSON.parse(JSON.stringify(await h.run('readGoogleSheetRows("file-1", "Sheet 1", true)'))), [{ Name: 'Ada' }]);
    await h.run('ensureGoogleToken(true, false, GOOGLE_IMPORT_SCOPES.google_doc)');
    assert.deepEqual(JSON.parse(JSON.stringify(await h.run('readGoogleDoc("file-1")'))), [{ id: 'file-1', title: 'Test document', text: 'Hello\nTable' }]);
    assert.deepEqual(JSON.parse(JSON.stringify(await h.run('readGoogleGmail()'))), [{
        id: 'msg-1', subject: 'Hello', from: 'sender@example.test', date: '', snippet: 'Snippet', body: 'Hello 🌍', bodyAvailable: true
    }]);
    assert.deepEqual(JSON.parse(JSON.stringify(await h.run('readGoogleCalendar()'))), [{
        id: 'event-1', summary: 'Meeting', start: '2026-12-01', end: '2026-12-02', location: '', description: ''
    }]);
    const calendar = new URL(h.calls.find(call => call.url?.includes('/calendar/')).url);
    assert.equal(calendar.searchParams.get('maxResults'), '10');
    assert.equal(calendar.searchParams.get('singleEvents'), 'true');
});

test('denied, expired and switched Google accounts fail explicitly', async () => {
    const h = harness();
    h.override({ scope: 'openid email profile' });
    await assert.rejects(h.run('ensureGoogleToken(true, false, GOOGLE_IMPORT_SCOPES.google_sheet)'), /did not grant/);
    assert.equal(h.run('googleAuth.token'), '');
    h.override({ expires_in: 0 });
    await assert.rejects(h.run('ensureGoogleToken(true, false, GOOGLE_IMPORT_SCOPES.google_sheet)'), /invalid token expiration/);
    h.override({});
    await h.run('ensureGoogleToken(true, false, GOOGLE_IMPORT_SCOPES.google_sheet)');
    let resolve;
    h.context.fetch = () => new Promise(done => { resolve = done; });
    const pending = h.run('listGoogleSpreadsheets("")');
    await new Promise(done => setImmediate(done));
    h.run('clearGoogleAuth()');
    resolve({ ok: true, json: async () => ({ files: [] }) });
    await assert.rejects(pending, /account changed/);
    await assert.rejects(h.run('listGoogleSheetTitles("file")'), /Connect Google/);
});

test('empty Google inbox and calendar work, but API failures remain visible', async () => {
    const h = harness();
    await h.run('ensureGoogleToken(true, false, GOOGLE_IMPORT_SCOPES.google_gmail)');
    h.context.fetch = async () => ({ ok: true, json: async () => ({}) });
    assert.equal((await h.run('readGoogleGmail()')).length, 0);
    assert.equal((await h.run('readGoogleCalendar()')).length, 0);
    h.context.fetch = async () => ({ ok: false, status: 403, json: async () => ({ error: { message: 'Access denied' } }) });
    await assert.rejects(h.run('readGoogleGmail()'), /HTTP 403.*Access denied/);
});

test('restored document selection survives connecting and saved workflows exclude credentials', async () => {
    const h = harness();
    const select = {
        value: '', options: [], disabled: true,
        replaceChildren(...options) { this.options = options; this.value = options[0]?.value || ''; },
        add(option) { this.options.push(option); },
        get selectedOptions() { return this.options.filter(option => option.value === this.value); }
    };
    const status = {}, preview = {}, connect = { addEventListener(name, fn) { this.click = fn; } };
    const switchButton = { addEventListener(name, fn) { this.click = fn; } };
    const el = {
        classList: { contains: () => false },
        querySelector(name) { return ({ '.status': status, '.google-connect': connect, '.google-switch': switchButton,
            '.google-doc-file': select, '.gs-preview, .google-preview': preview, '.gs-connect, .google-connect': connect })[name] || null; },
        querySelectorAll() { return [select]; }
    };
    h.context.el = el;
    h.context.nodes.push({ id: 'doc', type: 'google_doc', x: 1, y: 2, el });
    h.context.edges = [];
    h.context.FLOW_TYPES = new Set();
    h.context.UPLOAD_TYPES = new Set();
    h.run('restoreGoogleDoc(el, { documentId: "saved-doc", documentName: "Saved document" }); wireGoogleImport(el, "google_doc")');
    await connect.click();
    assert.equal(select.value, 'saved-doc');
    assert.equal(select.selectedOptions[0].textContent, 'Saved document');
    const start = page.indexOf('async function serializeWorkflow()');
    const end = page.indexOf('function validateLoadedWorkflow(', start);
    vm.runInContext(page.slice(start, end), h.context);
    const saved = JSON.parse(JSON.stringify(await h.run('serializeWorkflow()')));
    assert.deepEqual(saved.nodes[0].settings, { documentId: 'saved-doc', documentName: 'Saved document' });
    assert.ok(!JSON.stringify(saved).includes('test-token'));
    preview.textContent = 'Previous account data';
    h.setProfile('second@example.com');
    await switchButton.click();
    assert.equal(h.run('googleAuth.email'), 'second@example.com');
    assert.equal(select.value, '');
    assert.equal(preview.textContent, '');
});

test('Google imports become structured workflow rows', async () => {
    const h = harness();
    const blockStart = page.indexOf('      if (["google_doc", "google_gmail", "google_calendar"].includes(cur.type))');
    const blockEnd = page.indexOf('      if (cur.type === "brain")', blockStart);
    assert.ok(blockStart >= 0 && blockEnd > blockStart);
    const status = {}, preview = {}, state = { fileText: 'old file', rows: [{ old: true }] };
    Object.assign(h.context, {
        state, cur: { type: 'google_calendar', el: { querySelector: name => name === '.status' ? status : preview } },
        readGoogleImport: async () => [{ id: 'event-1', summary: 'Meeting' }]
    });
    await vm.runInContext(`(async () => { ${page.slice(blockStart, blockEnd)} })()`, h.context);
    assert.deepEqual(JSON.parse(JSON.stringify(state.result)), { result: { structuredContent: { rows: [{ id: 'event-1', summary: 'Meeting' }] } } });
    assert.equal(state.fileText, null);
    assert.match(preview.textContent, /Meeting/);
    for (const type of ['google_sheet', 'google_doc', 'google_gmail', 'google_calendar']) {
        assert.match(page, new RegExp(`data-type="${type}"`));
    }
});
