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
    const elements = Object.fromEntries(['btn-siteview', 'siteview-dialog', 'siteview-frame',
        'siteview-coordinates', 'siteview-link'].map(id => [id, new Element()]));
    const dialog = elements['siteview-dialog'];
    dialog.showModal = () => { dialog.open = true; };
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
        document: { getElementById: id => elements[id] },
        THREE: {
            Vector3: class {},
            Box3: class {
                setFromObject(object) { this.object = object; return this; }
                getCenter() { return this.object.center; }
                isEmpty() { return !!this.object.empty; }
            }
        },
        groundMap, selectedMeshes, currentIfcModel: {}, URL, URLSearchParams,
        showToast: (message, type) => errors.push({ message, type })
    });
    const start = page.indexOf('        const siteviewButton =');
    const end = page.indexOf('        const toastContainer =', start);
    assert.ok(start >= 0 && end > start);
    vm.runInContext(page.slice(start, end), context);
    vm.runInContext('inspectedExpressID = 42; updateSiteviewButton();', context);
    return { elements, dialog, mesh, selectedMeshes, groundMap, context, errors };
}

test('Siteview opens a Pegman panorama at the inspected element world center using the ground-map alignment', () => {
    const { elements, dialog, mesh } = setupSiteview();
    assert.equal(elements['btn-siteview'].hidden, false);
    elements['btn-siteview'].listeners.click();
    assert.equal(dialog.open, true);
    const embed = new URL(elements['siteview-frame'].src);
    assert.equal(embed.searchParams.get('layer'), 'c');
    assert.equal(embed.searchParams.get('output'), 'svembed');
    const [lat, lng] = embed.searchParams.get('cbll').split(',').map(Number);
    assert.ok(Math.abs(lat + .000898) < .000001, '100 m south of the configured model Z anchor');
    assert.ok(Math.abs(lng + 179.996508) < .000001, '500 m east of the model X anchor, wrapping the date line');
    const link = new URL(elements['siteview-link'].href);
    assert.equal(link.searchParams.get('map_action'), 'pano');
    assert.equal(link.searchParams.get('viewpoint'), embed.searchParams.get('cbll'));
    assert.match(elements['siteview-coordinates'].textContent, /Element #42/);
    mesh.center.y = 500;
    elements['btn-siteview'].listeners.click();
    assert.equal(new URL(elements['siteview-frame'].src).searchParams.get('cbll'), embed.searchParams.get('cbll'),
        'IFC height does not change latitude/longitude');
    elements['siteview-dialog'].listeners.close();
    assert.equal(elements['siteview-frame'].src, undefined, 'Closing unloads the external panorama');
});

test('Siteview requires both the loaded map and the inspected element, not another selected element', () => {
    const { elements, selectedMeshes, groundMap, context, errors, dialog } = setupSiteview();
    groundMap.visible = false;
    vm.runInContext('updateSiteviewButton();', context);
    assert.equal(elements['btn-siteview'].hidden, true);
    elements['btn-siteview'].listeners.click();
    assert.equal(errors.at(-1).type, 'error');
    assert.equal(dialog.open, undefined);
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
    const { elements, mesh, errors, dialog } = setupSiteview();
    mesh.empty = true;
    elements['btn-siteview'].listeners.click();
    mesh.empty = false;
    mesh.center.x = NaN;
    elements['btn-siteview'].listeners.click();
    assert.equal(errors.length, 2);
    assert.ok(errors.every(({ type, message }) => type === 'error' && /valid geometry/.test(message)));
    assert.equal(dialog.open, undefined);
    elements['siteview-frame'].listeners.error();
    assert.match(errors.at(-1).message, /Google Maps link/);
});
