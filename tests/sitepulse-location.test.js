import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { createGroundLocationPin, updateLocationMarker } from '../pages/sitepulse/sitepulse-location.js';
import { createMapPlacement, getMapLinks } from '../pages/sitepulse/sitepulse-ground-map.js';

class Element {
    children = [];
    listeners = {};
    attributes = {};
    style = {};
    append(...children) { this.children.push(...children); }
    replaceChildren(...children) { this.children = children; }
    setAttribute(name, value) { this.attributes[name] = value; }
    addEventListener(name, handler) { this.listeners[name] = handler; }
}

function setup(t) {
    const previousDocument = globalThis.document, previousL = globalThis.L, previousWindow = globalThis.window;
    t.after(() => {
        globalThis.document = previousDocument;
        globalThis.L = previousL;
        globalThis.window = previousWindow;
    });
    globalThis.document = { createElement: () => new Element(), body: new Element() };
    globalThis.window = { innerWidth: 1000, innerHeight: 800 };
    const markers = [];
    globalThis.L = {
        divIcon: options => options,
        marker(location, options) {
            const marker = {
                location, options,
                addTo(map) { this.map = map; markers.push(this); return this; },
                setLatLng(value) { this.location = value; return this; },
                bindPopup(content) { this.content = content; return this; },
                remove() { this.removed = true; }
            };
            return marker;
        }
    };
    return markers;
}

test('Leaflet location pins animate and reuse their marker with updated HTML information', t => {
    const markers = setup(t), map = {};
    const location = { lat: 1.4, lng: 103.9, accuracy: 12.3 };
    const marker = updateLocationMarker(globalThis.L, map, null, location);
    assert.match(marker.options.icon.html, /location-pin-pulse/);
    assert.equal(marker.content.children[0].textContent, 'Your location');
    assert.deepEqual(marker.content.children[1].children.map(element => element.textContent),
        ['Latitude', '1.400000', 'Longitude', '103.900000', 'Accuracy', '12 m']);
    const updated = updateLocationMarker(globalThis.L, map, marker, { lat: 2, lng: 104, accuracy: 3 });
    assert.equal(updated, marker);
    assert.equal(markers.length, 1);
    assert.equal(marker.content.children[1].children[1].textContent, '2.000000');
});

test('the Leaflet dialog My Location control creates and updates the same clickable location pin', t => {
    const markers = setup(t), handlers = {}, locate = new Element(), status = {};
    const page = readFileSync(new URL('../pages/sitepulse/sitepulse.html', import.meta.url), 'utf8');
    let requested = false;
    const context = vm.createContext({
        L: globalThis.L, locate, status, updateLocationMarker,
        window: { isSecureContext: true }, navigator: { geolocation: {} },
        map: {
            on: (name, handler) => { handlers[name] = handler; },
            locate: () => { requested = true; }
        }
    });
    const start = page.indexOf('            let locationMarker;');
    const end = page.indexOf('\n        }\n    </script>', start);
    assert.ok(start >= 0 && end > start);
    vm.runInContext(page.slice(start, end), context);
    locate.listeners.click();
    assert.equal(requested, true);
    handlers.locationfound({ latlng: { lat: 1.4, lng: 103.9 }, accuracy: 10 });
    assert.equal(markers.length, 1);
    assert.equal(markers[0].content.children[1].children[5].textContent, '10 m');
    assert.equal(locate.disabled, false);
    handlers.locationfound({ latlng: { lat: 1.5, lng: 104 }, accuracy: 2 });
    assert.equal(markers.length, 1);
    assert.equal(markers[0].content.children[1].children[1].textContent, '1.500000');
});

test('ground location pin is clickable in 3D and persists through map-mode changes and hiding', t => {
    const markers = setup(t);
    class Vector {
        set(x, y, z) { Object.assign(this, { x, y, z }); return this; }
        project() { this.x = 0; this.y = 0; this.z = 0; return this; }
    }
    const groundMap = {
        visible: true, interactiveMap: null,
        fromLatLng: () => ({ x: 10, z: 20 })
    };
    const pin = createGroundLocationPin({ Vector3: Vector }, groundMap, -.15, { target: {} });
    const overlay = document.body.children[0], camera = { updateMatrixWorld() {} };
    pin.setLocation({ lat: 1.4, lng: 103.9, accuracy: 5 });
    pin.update(camera);
    assert.equal(overlay.hidden, false);
    assert.equal(overlay.style.left, '500px');
    const [button, popup] = overlay.children;
    button.listeners.click({ stopPropagation() {} });
    assert.equal(popup.hidden, false);
    assert.equal(button.attributes['aria-expanded'], 'true');
    assert.equal(popup.children[0].children[0].textContent, 'Your location');
    groundMap.interactiveMap = {};
    pin.update(camera);
    assert.equal(overlay.hidden, true);
    assert.equal(markers.length, 1);
    pin.update(camera);
    assert.equal(markers.length, 1, 'Rendering must not recreate markers');
    groundMap.visible = false;
    pin.update(camera);
    assert.equal(markers[0].removed, true);
    groundMap.visible = true;
    groundMap.interactiveMap = null;
    pin.update(camera);
    assert.equal(overlay.hidden, false);
});

function setupSiteview() {
    const page = readFileSync(new URL('../pages/sitepulse/sitepulse.html', import.meta.url), 'utf8');
    const elements = Object.fromEntries(['btn-siteview', 'siteview-panel', 'siteview-frame',
        'siteview-coordinates', 'siteview-link', 'siteview-global-id', 'siteview-model-coordinates',
        'siteview-alt'].map(id => [id, new Element()]));
    const panel = elements['siteview-panel'];
    const classes = new Set();
    panel.classList = {
        add: name => classes.add(name),
        remove: (...names) => names.forEach(name => classes.delete(name)),
        contains: name => classes.has(name),
        toggle(name) { if (classes.has(name)) classes.delete(name); else classes.add(name); }
    };
    panel.dataset = new Proxy({}, {
        set(target, key, value) { target[key] = String(value); return true; }
    });
    panel.style.display = 'none';
    panel.getBoundingClientRect = () => ({ left: 50, top: 80, width: 900, height: 600 });
    const header = new Element(), minimize = new Element(), maximize = new Element(), close = new Element();
    header.setPointerCapture = header.releasePointerCapture = () => {};
    panel.querySelector = selector => ({
        '.min-btn': minimize, '.max-btn': maximize, '.panel-header': header,
        '.panel-header, .inspector-header, .val-header, .chart-modal-header': header,
        '.inspector-title, .val-title, .panel-header span, .chart-modal-title': { innerText: 'Siteview' }
    })[selector];
    panel.querySelectorAll = () => [close];
    const dock = new Element();
    const createElement = () => {
        const element = new Element();
        element.dataset = {};
        element.remove = () => { dock.children = dock.children.filter(child => child !== element); };
        return element;
    };
    dock.appendChild = element => dock.append(element);
    elements['siteview-frame'].removeAttribute = name => { delete elements['siteview-frame'][name]; };
    const mesh = { center: { x: 510, y: 35, z: 120 } };
    const selectedMeshes = new Map([[42, mesh]]);
    const crs = {
        latLngToPoint: ({ lat, lng }) => ({
            x: 256 * (lng + 180) / 360,
            y: 256 * (.5 - Math.asinh(Math.tan(lat * Math.PI / 180)) / (2 * Math.PI))
        }),
        pointToLatLng: ({ x, y }) => ({
            lat: Math.atan(Math.sinh(Math.PI * (1 - 2 * y / 256))) * 180 / Math.PI,
            lng: 360 * x / 256 - 180
        })
    };
    const placement = createMapPlacement(crs, { lat: 0, lng: 179.999, x: 10, z: 20 });
    const groundMap = {
        visible: true,
        getLinks: point => getMapLinks(placement.toLatLng(point), 13)
    };
    const errors = [];
    const context = vm.createContext({
        document: { getElementById: id => elements[id], createElement, querySelectorAll: () => [] },
        THREE: {
            Vector3: class {},
            Box3: class {
                setFromObject(object) { this.object = object; return this; }
                getCenter() { return this.object.center; }
                isEmpty() { return !!this.object.empty; }
            }
        },
        groundMap, selectedMeshes, currentIfcModel: {}, currentModelID: 7, URL, URLSearchParams,
        ifcAPI: { GetLine(modelID, expressID) {
            assert.equal(modelID, 7);
            assert.equal(expressID, 42);
            return { GlobalId: { value: '2O2Fr$t4X7Zf8NOew3FLOH' } };
        } },
        minimizedDock: dock, updateDashboardGrid() {}, refreshReopenButtons() {},
        showToast: (message, type) => errors.push({ message, type }), console
    });
    const start = page.indexOf('        const siteviewButton =');
    const end = page.indexOf('        const toastContainer =', start);
    assert.ok(start >= 0 && end > start);
    vm.runInContext(page.slice(start, end), context);
    const setupStart = page.indexOf('        function setupWindow(');
    const setupEnd = page.indexOf("\n        setupWindow('inspector-panel')", setupStart);
    const dragStart = page.indexOf('        function makePanelDraggable(');
    const dragEnd = page.indexOf('        function makePanelResizable(', dragStart);
    vm.runInContext(page.slice(setupStart, setupEnd) + page.slice(dragStart, dragEnd), context);
    vm.runInContext("setupWindow('siteview-panel'); makePanelDraggable(siteviewPanel);", context);
    vm.runInContext('inspectedExpressID = 42; updateSiteviewButton();', context);
    return { elements, panel, mesh, selectedMeshes, groundMap, context, errors, dock, header, minimize, maximize, close };
}

test('Siteview opens a Pegman panorama at the inspected element world center using the ground-map alignment', () => {
    const { elements, panel, mesh, close } = setupSiteview();
    assert.equal(elements['btn-siteview'].hidden, false);
    elements['btn-siteview'].listeners.click();
    assert.equal(panel.style.display, 'flex');
    const embed = new URL(elements['siteview-frame'].src);
    assert.equal(embed.searchParams.get('layer'), 'c');
    assert.equal(embed.searchParams.get('output'), 'svembed');
    const [lat, lng] = embed.searchParams.get('cbll').split(',').map(Number);
    assert.ok(Math.abs(lat + .000898) < .000001, '100 m south of the configured model Z anchor');
    assert.ok(Math.abs(lng + 179.996508) < .000001, '500 m east of the model X anchor, wrapping the date line');
    const link = new URL(elements['siteview-link'].href);
    assert.equal(link.searchParams.get('map_action'), 'pano');
    assert.equal(link.searchParams.get('viewpoint'), embed.searchParams.get('cbll'));
    assert.equal(elements['siteview-coordinates'].textContent, embed.searchParams.get('cbll'));
    assert.equal(elements['siteview-global-id'].textContent, '2O2Fr$t4X7Zf8NOew3FLOH');
    assert.equal(elements['siteview-model-coordinates'].textContent, '510.000, 35.000, 120.000');
    assert.equal(elements['siteview-alt'].textContent, '35.000');
    mesh.center.y = 500;
    elements['btn-siteview'].listeners.click();
    assert.equal(new URL(elements['siteview-frame'].src).searchParams.get('cbll'), embed.searchParams.get('cbll'),
        'IFC height does not change latitude/longitude');
    assert.equal(elements['siteview-alt'].textContent, '500.000');
    close.listeners.click({ stopPropagation() {} });
    assert.equal(elements['siteview-frame'].src, undefined, 'Closing unloads the external panorama');
});

test('Siteview requires both the loaded map and the inspected element, not another selected element', () => {
    const { elements, selectedMeshes, groundMap, context, errors, panel } = setupSiteview();
    groundMap.visible = false;
    vm.runInContext('updateSiteviewButton();', context);
    assert.equal(elements['btn-siteview'].hidden, true);
    elements['btn-siteview'].listeners.click();
    assert.equal(errors.at(-1).type, 'error');
    assert.equal(panel.style.display, 'none');
    groundMap.visible = true;
    selectedMeshes.delete(42);
    selectedMeshes.set(99, { center: { x: 0, y: 0, z: 0 } });
    vm.runInContext('updateSiteviewButton();', context);
    assert.equal(elements['btn-siteview'].hidden, true);
    elements['btn-siteview'].listeners.click();
    assert.equal(errors.length, 2);
    vm.runInContext('currentIfcModel = null; updateSiteviewButton();', context);
    assert.equal(elements['btn-siteview'].hidden, true);
});

test('Siteview rejects empty or nonfinite geometry and reports frame failures', () => {
    const { elements, mesh, errors, panel } = setupSiteview();
    mesh.empty = true;
    elements['btn-siteview'].listeners.click();
    mesh.empty = false;
    mesh.center.x = NaN;
    elements['btn-siteview'].listeners.click();
    assert.equal(errors.length, 2);
    assert.ok(errors.every(({ type, message }) => type === 'error' && /valid geometry/.test(message)));
    assert.equal(panel.style.display, 'none');
    elements['siteview-frame'].listeners.error();
    assert.match(errors.at(-1).message, /Google Maps link/);
});

test('Siteview supports dragging, maximize/restore, minimize to dock and close without losing the selected element', () => {
    const { elements, panel, header, minimize, maximize, close, dock, selectedMeshes } = setupSiteview();
    const event = { stopPropagation() {} };
    elements['btn-siteview'].listeners.click();
    const panorama = elements['siteview-frame'].src;
    header.listeners.pointerdown({
        target: { closest: () => null }, clientX: 100, clientY: 100, pointerId: 1, preventDefault() {}
    });
    header.listeners.pointermove({ clientX: 130, clientY: 120 });
    assert.equal(panel.style.left, '80px');
    assert.equal(panel.style.top, '100px');
    header.listeners.pointerup({ pointerId: 1 });
    assert.equal(panel.classList.contains('dragging'), false);
    maximize.listeners.click(event);
    assert.equal(panel.classList.contains('maximized'), true);
    minimize.listeners.click(event);
    assert.equal(panel.style.display, 'none');
    assert.equal(dock.children.length, 1);
    assert.equal(elements['siteview-frame'].src, panorama, 'Minimize keeps the panorama loaded');
    dock.children[0].onclick();
    assert.equal(panel.style.display, 'flex');
    assert.equal(panel.classList.contains('maximized'), true, 'Dock restores maximized state');
    maximize.listeners.click(event);
    assert.equal(panel.classList.contains('maximized'), false);
    assert.equal(panel.style.left, '80px', 'Restore retains dragged position');
    minimize.listeners.click(event);
    elements['btn-siteview'].listeners.click();
    assert.equal(dock.children.length, 0, 'The Siteview button restores the panel without a stale dock entry');
    close.listeners.click(event);
    assert.equal(panel.style.display, 'none');
    assert.equal(elements['siteview-frame'].src, undefined);
    assert.equal(selectedMeshes.size, 1, 'Closing Siteview does not clear model selection');
});

test('Siteview explicitly handles missing Global IDs and property-read errors', () => {
    const { elements, context, errors, panel } = setupSiteview();
    vm.runInContext('ifcAPI.GetLine = () => ({});', context);
    elements['btn-siteview'].listeners.click();
    assert.match(elements['siteview-global-id'].textContent, /no Global ID/);
    vm.runInContext("closeSiteview(); ifcAPI.GetLine = () => { throw new Error('IFC read failed'); }; console = { error() {} };", context);
    elements['btn-siteview'].listeners.click();
    assert.equal(panel.style.display, 'none');
    assert.match(errors.at(-1).message, /Could not read the element Global ID/);
});
