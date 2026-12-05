import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const page = readFileSync(new URL('../pages/modeliq/modeliq.html', import.meta.url), 'utf8');

test('one background button switches the viewer scene, icon and accessible action', () => {
    assert.match(page, /id="backgroundToggle"[^>]*aria-label="Switch to bright background"/);
    assert.match(page, /id="darkBackgroundIcon"[^>]* hidden/);
    assert.match(page, /id="brightBackgroundIcon"[^>]*>/);
    const button = {
        attributes: {},
        setAttribute(name, value) { this.attributes[name] = value; },
        addEventListener(_type, callback) { this.click = callback; }
    };
    const elements = {
        backgroundToggle: button,
        darkBackgroundIcon: { hidden: true, toggleAttribute(_name, hidden) { this.hidden = hidden; } },
        brightBackgroundIcon: { hidden: false, toggleAttribute(_name, hidden) { this.hidden = hidden; } }
    };
    const scene = { background: { set(color) { this.color = color; } } };
    const start = page.indexOf('const backgroundToggle =');
    const end = page.indexOf('const camera =', start);
    assert.ok(start >= 0 && end > start);
    vm.runInNewContext(page.slice(start, end), {
        document: { getElementById: id => elements[id] }, scene
    });

    button.click();
    assert.equal(scene.background.color, 0xf2f4f6);
    assert.equal(elements.darkBackgroundIcon.hidden, false);
    assert.equal(elements.brightBackgroundIcon.hidden, true);
    assert.equal(button.attributes['aria-label'], 'Switch to dark background');
    assert.equal(button.title, button.attributes['aria-label']);
    button.click();
    assert.equal(scene.background.color, 0x252a2e);
    assert.equal(elements.darkBackgroundIcon.hidden, true);
    assert.equal(elements.brightBackgroundIcon.hidden, false);
    assert.equal(button.attributes['aria-label'], 'Switch to bright background');
    assert.equal(button.title, button.attributes['aria-label']);
});

test('floating panels stay below the toolbar when moved or maximized', () => {
    const element = () => ({
        listeners: {},
        addEventListener(type, callback) { this.listeners[type] = callback; },
        setPointerCapture() {}
    });
    const header = element(), handle = element(), min = element(), max = element(), close = element();
    const classes = new Set();
    const panel = {
        style: {},
        classList: {
            contains: name => classes.has(name),
            add: name => classes.add(name),
            remove: name => classes.delete(name),
            toggle: name => classes.has(name) ? classes.delete(name) : classes.add(name)
        },
        querySelector: selector => ({
            '.fheader': header, '.fhandle': handle, '.win-min': min, '.win-max': max, '.win-close': close
        })[selector],
        getBoundingClientRect: () => ({ left: 15, top: 71, width: 300, height: 420 })
    };
    const resize = {};
    const start = page.indexOf('function makeWindow(');
    const end = page.indexOf('const panel = document.getElementById("toolbar")', start);
    assert.ok(start >= 0 && end > start);
    const context = vm.createContext({
        document: { getElementById: () => ({ offsetHeight: 56 }) },
        window: { innerWidth: 800, innerHeight: 600, addEventListener: (type, cb) => { resize[type] = cb; } },
        panel
    });
    vm.runInContext(page.slice(start, end) + '\nmakeWindow(panel);', context);
    header.listeners.pointerdown({ target: { closest: () => false }, clientX: 20, clientY: 75 });
    header.listeners.pointermove({ clientX: 20, clientY: 0 });
    assert.equal(panel.style.top, '56px');
    max.listeners.click();
    assert.equal(panel.style.top, '56px');
    assert.equal(panel.style.height, '544px');
    context.window.innerHeight = 500;
    resize.resize();
    assert.equal(panel.style.height, '444px');
    max.listeners.click();
    assert.equal(panel.style.top, '71px');
});
