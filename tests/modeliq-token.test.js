import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

test('ModelIQ fills the password field when the Workspace access token arrives', async () => {
    const source = readFileSync(new URL('../pages/modeliq/modeliq-master.js', import.meta.url), 'utf8');
    const start = source.indexOf('        API_Ext.extension.getPermission("accesstoken").then(');
    const end = source.indexOf('        API_Ext.extension.setStatusMessage("Running...")', start);
    assert.ok(start >= 0 && end > start);
    const elements = { hdnAccessTokenDetail: { value: '' }, token: { value: '' } };
    let resolvePermission;
    const permission = new Promise(resolve => { resolvePermission = resolve; });
    vm.runInNewContext(source.slice(start, end), {
        API_Ext: { extension: { getPermission: () => permission } },
        document: { getElementById: id => elements[id] }
    });
    assert.equal(elements.token.value, '');
    resolvePermission('workspace-test-token');
    await permission;
    assert.equal(elements.token.value, 'workspace-test-token');
    assert.equal(elements.hdnAccessTokenDetail.value, elements.token.value);
});
