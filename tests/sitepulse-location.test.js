import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { createGroundLocationPin, updateLocationMarker } from '../pages/sitepulse/sitepulse-location.js';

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
