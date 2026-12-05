import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const page = readFileSync(new URL('../pages/modeliq/modeliq.html', import.meta.url), 'utf8');

function section(startText, endText) {
    const start = page.indexOf(startText);
    const end = page.indexOf(endText, start);
    assert.ok(start >= 0 && end > start);
    return page.slice(start, end);
}

test('selection controls support single, multi-model area and assembly selection', async () => {
    assert.match(page, /id="gridToggle"[\s\S]*?id="selectionModes"[\s\S]*?id="transparency"[\s\S]*?id="viewSelect"/);
    const canvas = {
        listeners: {}, captures: {}, style: {}, captured: false,
        addEventListener(type, fn, options) {
            this.listeners[type] = fn;
            this.captures[type] = options?.capture === true;
        },
        setPointerCapture() { this.captured = true; },
        hasPointerCapture() { return this.captured; },
        releasePointerCapture() {
            this.captured = false;
            this.listeners.lostpointercapture();
        }
    };
    const buttons = ['single', 'area', 'assembly'].map(mode => ({
        dataset: { mode }, attributes: {},
        setAttribute(name, value) { this.attributes[name] = value; },
        addEventListener(_type, fn) { this.click = fn; }
    }));
    const box = { style: {} }, controls = { enabled: true };
    const calls = [], selections = [];
    const model = (name, ids) => ({
        object: { visible: true },
        async rectangleRaycast(data) { calls.push({ name, data }); return { localIds: ids }; },
        async getItemsByVisibility() { return [1, 3]; },
        async getSpatialStructure() {
            return { children: [{ localId: 10, category: 'IFCELEMENTASSEMBLY', children: [
                { localId: 1 }, { localId: 2 }, { localId: 3 }
            ] }] };
        },
        async getItemsChildren() { return [1, 2, 3]; }
    });
    const a = model('a', [1, 2]), b = model('b', [3]), hidden = model('hidden', [4]);
    hidden.object.visible = false;
    const context = vm.createContext({
        document: { querySelectorAll: () => buttons, getElementById: () => box },
        renderer: { domElement: canvas }, controls, camera: {},
        THREE: { Vector2: class { constructor(x, y) { this.x = x; this.y = y; } } },
        fragments: { models: { list: new Map([['a', a], ['b', b], ['hidden', hidden]]) } },
        pickObject: async () => ({ model: a, hit: { localId: 1 } }),
        selectObjects: async (model, ids) => selections.push([{ model, ids }]),
        selectGroups: async groups => selections.push(groups),
        clearSelection: async () => {}, showMessage: () => {},
        showErrObj: error => { throw error; }
    });
    vm.runInContext(section('const selectionButtons =', '// ---------- Properties panel ----------'), context);
    const event = (x, y) => ({
        button: 0, isPrimary: true, pointerId: 1, clientX: x, clientY: y,
        preventDefault() { this.defaultPrevented = true; },
        stopImmediatePropagation() { this.stopped = true; }
    });
    const dispatch = async (type, e) => {
        // A camera handler registered first can release capture before a bubbling selection handler.
        if (!canvas.captures[type] && type === 'pointerup' && canvas.captured) canvas.releasePointerCapture();
        await canvas.listeners[type](e);
        if (canvas.captures[type] && type === 'pointerup' && !e.stopped && canvas.captured) canvas.releasePointerCapture();
    };
    buttons[1].click();
    assert.equal(controls.enabled, false);
    assert.equal(buttons[1].attributes['aria-pressed'], 'true');
    const areaDown = event(100, 120);
    await dispatch('pointerdown', areaDown);
    assert.equal(areaDown.defaultPrevented, true);
    assert.equal(areaDown.stopped, true);
    canvas.listeners.pointermove(event(20, 40));
    assert.equal(box.style.left, '20px');
    assert.equal(box.style.width, '80px');
    const areaUp = event(20, 40);
    await dispatch('pointerup', areaUp);
    assert.equal(areaUp.stopped, true);
    assert.equal(box.style.display, 'none');
    assert.deepEqual(Array.from(selections[0], group => Array.from(group.ids)), [[1], [3]]);
    assert.equal(calls.length, 2);
    assert.deepEqual([calls[0].data.topLeft.x, calls[0].data.topLeft.y, calls[0].data.bottomRight.x, calls[0].data.bottomRight.y], [20, 40, 100, 120]);
    canvas.listeners.pointerdown(event(1, 1));
    canvas.listeners.pointercancel();
    assert.equal(canvas.captured, false);
    assert.equal(box.style.display, 'none');
    buttons[2].click();
    assert.equal(controls.enabled, true);
    canvas.listeners.pointerdown(event(10, 10));
    await canvas.listeners.pointerup(event(10, 10));
    assert.deepEqual(Array.from(selections[1][0].ids), [1, 3]);
    buttons[0].click();
    canvas.listeners.pointerdown(event(10, 10));
    await canvas.listeners.pointerup(event(10, 10));
    assert.deepEqual(Array.from(selections[2][0].ids), [1]);
    canvas.listeners.pointerdown(event(10, 10));
    await canvas.listeners.pointerup(event(20, 20));
    assert.equal(selections.length, 3);
});

test('opacity starts at 100% and changes are serialized from invisible to opaque', async () => {
    assert.match(page, /id="transparencyValue">100%<\/output>/);
    assert.match(page, /id="transparency"[^>]*min="0"[^>]*max="100"[^>]*value="100"/);
    const calls = [], updates = [], errors = [];
    let release;
    const first = new Promise(resolve => { release = resolve; });
    const model = {
        async setOpacity(ids, value) { calls.push(['set', ids, value]); await first; }
    };
    const slider = { addEventListener(_type, fn) { this.input = fn; } };
    const output = {};
    const context = vm.createContext({
        document: { getElementById: id => id === 'transparency' ? slider : output },
        fragments: { models: { list: new Map([['model', model]]) }, update: () => updates.push(true) },
        showErrObj: error => errors.push(error)
    });
    vm.runInContext(section('let opacity =', 'controls.addEventListener("change"'), context);
    assert.equal(vm.runInContext('opacity', context), 100);
    slider.input({ target: { value: '40' } });
    slider.input({ target: { value: '0' } });
    slider.input({ target: { value: '100' } });
    await Promise.resolve();
    assert.deepEqual(calls, [['set', undefined, 0.4]]);
    release();
    await vm.runInContext('opacityQueue', context);
    assert.deepEqual(calls, [['set', undefined, 0.4], ['set', undefined, 0], ['set', undefined, 1]]);
    assert.equal(output.textContent, '100%');
    assert.equal(updates.length, 3);
    assert.deepEqual(errors, []);
});

test('newly loaded models receive the current opacity, including the default', async () => {
    const calls = [];
    const model = {};
    const context = vm.createContext({
        fragments: { load: async () => {}, models: { list: new Map([['model_1', model], ['model_2', model]]) } },
        modelCount: 0, loadedFiles: new Map(), opacity: 100,
        queueOpacity: async (models, value) => calls.push([models[0], value]),
        setStatus() {}, renderFileList() {}, setTimeout() {}, fitGrid() {}, async addToTree() {}
    });
    vm.runInContext(section('async function showModel(', '// ---------- Loaded files list'), context);
    await vm.runInContext('showModel(new Uint8Array([1]), "frag")', context);
    context.opacity = 0;
    await vm.runInContext('showModel(new Uint8Array([1]), "frag")', context);
    assert.deepEqual(calls, [[model, 100], [model, 0]]);
});

test('multi-model selection preserves opacity and navigates and clears all selected groups', async () => {
    const calls = [], shown = [];
    const makeModel = name => ({
        async setColor(ids) { calls.push([name, 'color', Array.from(ids)]); },
        async resetColor(ids) { calls.push([name, 'reset', Array.from(ids)]); }
    });
    const a = makeModel('a'), b = makeModel('b');
    const nav = { style: {} }, label = {};
    const context = vm.createContext({
        document: { getElementById: id => id === 'propNav' ? nav : label },
        HIGHLIGHT_COLOR: {}, USE_FILL_HIGHLIGHT: true,
        clearOutline() {}, markNode() {},
        async drawOutline(model, id) { shown.push([model, id]); },
        async showProperties() {}, fragments: { update() {} },
        a, b
    });
    vm.runInContext('let selected = null;\n' + section('async function highlightIds(', 'document.getElementById("propPrev")'), context);
    await vm.runInContext('selectGroups([{ model: a, ids: [1, 2] }, { model: b, ids: [3] }])', context);
    assert.deepEqual(calls, [['a', 'color', [1, 2]], ['b', 'color', [3]]]);
    assert.equal(label.textContent, '1 / 3');
    await vm.runInContext('stepSelection(-1)', context);
    assert.deepEqual(shown.at(-1), [b, 3]);
    assert.equal(label.textContent, '3 / 3');
    await vm.runInContext('clearSelection()', context);
    assert.deepEqual(calls.slice(2), [['a', 'reset', [1, 2]], ['b', 'reset', [3]]]);
    assert.equal(nav.style.display, 'none');
});
