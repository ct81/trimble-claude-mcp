import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const page = readFileSync(new URL('../pages/sitepulse/sitepulse.html', import.meta.url), 'utf8');

class Element {
    constructor(tag = 'div') { this.tag = tag; }
    children = [];
    listeners = {};
    classList = { add() {}, remove() {} };
    addEventListener(event, handler) { this.listeners[event] = handler; }
    append(...children) { this.children.push(...children); }
    appendChild(child) { this.children.push(child); }
    replaceChildren() { this.children = []; }
    setAttribute(name, value) { this[name] = value; }
    getAttribute(name) { return this[name]; }
    focus() { this.focused = true; }
    querySelectorAll() { return []; }
}
class Group {
    children = [];
    visible = true;
    add(child) {
        if (child.parent) child.parent.children.splice(child.parent.children.indexOf(child), 1);
        child.parent = this;
        this.children.push(child);
    }
    remove(child) { this.children = this.children.filter(item => item !== child); child.parent = null; }
    traverse(fn) { fn(this); this.children.forEach(child => child.traverse ? child.traverse(fn) : fn(child)); }
    traverseVisible(fn) {
        if (!this.visible) return;
        fn(this);
        this.children.forEach(child => {
            if (child.traverseVisible) child.traverseVisible(fn);
            else if (child.visible) fn(child);
        });
    }
}

test('Reset 3D frames the model in portrait and landscape and exits interactive map mode', () => {
    class Vector {
        constructor(x = 0, y = 0, z = 0) { Object.assign(this, { x, y, z }); }
        length() { return Math.hypot(this.x, this.y, this.z); }
        copy(other) { Object.assign(this, other); return this; }
        add(other) { this.x += other.x; this.y += other.y; this.z += other.z; return this; }
        normalize() { return this.multiplyScalar(1 / this.length()); }
        multiplyScalar(n) { this.x *= n; this.y *= n; this.z *= n; return this; }
    }
    let empty = false, switched = false, stopped = false, cancelled = false;
    const button = new Element(), messages = [];
    const camera = { fov: 45, aspect: 1, far: 2000, position: new Vector(), updateProjectionMatrix() {} };
    const controls = { target: new Vector(), maxDistance: 10000, update() {}, enabled: false };
    const context = vm.createContext({
        document: { getElementById: () => button },
        currentIfcModel: {}, camera, controls, selectionMode: 'single', groundMapMode: {},
        THREE: {
            Vector3: Vector,
            Box3: class {
                setFromObject() { return this; }
                isEmpty() { return empty; }
                getCenter(v) { return v.copy({ x: 5, y: 7, z: 9 }); }
                getSize(v) { return v.copy({ x: 80, y: 60, z: 100 }); }
            },
            MathUtils: { degToRad: n => n * Math.PI / 180 }
        },
        groundMap: { visible: true, mode: 'interactive', setMode(mode) { this.mode = mode; switched = true; return true; } },
        stopWalkMode() {}, stopMapSimulation() { stopped = true; }, resetGroundMapLocation() { cancelled = true; },
        updateGroundMapAttribution() {}, showToast: message => messages.push(message)
    });
    const start = page.indexOf("        document.getElementById('btn-reset-3d').addEventListener");
    const end = page.indexOf("        const btnFullscreen", start);
    assert.ok(start >= 0 && end > start);
    vm.runInContext(page.slice(start, end), context);
    for (const aspect of [0.5, 2]) {
        camera.aspect = aspect;
        button.listeners.click();
        const distance = Math.hypot(camera.position.x - 5, camera.position.y - 7, camera.position.z - 9);
        const halfFov = Math.min(Math.PI / 8, Math.atan(Math.tan(Math.PI / 8) * aspect));
        assert.ok(distance * Math.sin(halfFov) >= Math.hypot(80, 60, 100) / 2);
        assert.deepEqual([controls.target.x, controls.target.y, controls.target.z], [5, 7, 9]);
    }
    assert.ok(switched && stopped && cancelled && controls.enabled);
    assert.equal(context.groundMapMode.value, 'overlay');
    context.currentIfcModel = null;
    button.listeners.click();
    assert.match(messages.pop(), /Load a 3D model/);
    context.currentIfcModel = {};
    empty = true;
    button.listeners.click();
    assert.match(messages.pop(), /no geometry/);
});

test('Settings My Location opens the configured map and reuses GPS error and cancellation handling', () => {
    class Vector {
        constructor(x = 0, y = 0, z = 0) { Object.assign(this, { x, y, z }); }
        add(other) { this.x += other.x; this.y += other.y; this.z += other.z; }
    }
    const ids = ['ground-map-locate', 'btn-my-location', 'map-settings', 'map-lat', 'map-lng', 'map-x', 'map-z'];
    const elements = Object.fromEntries(ids.map(id => [id, new Element()]));
    elements['map-settings'].reportValidity = () => true;
    [1.3521, 103.8198, 0, 0].forEach((value, i) => { elements[ids[i + 3]].valueAsNumber = value; });
    let success, failure, anchor, updated = 0;
    const messages = [], locations = [], hideGroundMap = {}, groundMapLayers = {}, groundMapTools = {};
    const groundMap = {
        visible: false,
        show(value) { anchor = value; this.visible = true; return true; },
        fromLatLng: () => ({ x: 12, z: 24 })
    };
    const context = vm.createContext({
        document: { getElementById: id => elements[id] }, window: { isSecureContext: true },
        navigator: { geolocation: { getCurrentPosition(ok, fail) { success = ok; failure = fail; } } },
        THREE: { Vector3: Vector }, groundMap, groundMapLayer: { value: 'Street' },
        groundMapLocate: elements['ground-map-locate'], settingsLocate: elements['btn-my-location'],
        camera: { position: new Vector(1, 20, 2) }, controls: { target: new Vector(2, 0, 4), update() {} },
        locationRequest: 0, hideGroundMap, groundMapLayers, groundMapTools,
        groundLocationPin: { setLocation: location => locations.push(location) },
        stopVehicleSimulation() {}, updateGroundMapAttribution() {}, updateGroundMapLinks() { updated++; },
        showToast: message => messages.push(message)
    });
    const resetStart = page.indexOf('        function resetGroundMapLocation()');
    const resetEnd = page.indexOf('        function updateGroundMapAttribution()', resetStart);
    const start = page.indexOf('        function locateGroundMap()');
    const end = page.indexOf("        document.getElementById('set-grid')", start);
    assert.ok(resetStart >= 0 && resetEnd > resetStart && start >= 0 && end > start);
    vm.runInContext(page.slice(resetStart, resetEnd) + page.slice(start, end), context);
    elements['btn-my-location'].listeners.click();
    assert.equal(elements['ground-map-locate'].disabled, true);
    success({ coords: { latitude: 1.4, longitude: 103.9, accuracy: 12 } });
    assert.deepEqual({ ...locations[0] }, { lat: 1.4, lng: 103.9, accuracy: 12 });
    assert.deepEqual({ ...anchor }, { lat: 1.3521, lng: 103.8198, x: 0, z: 0 });
    assert.deepEqual([context.controls.target.x, context.controls.target.z], [12, 24]);
    assert.deepEqual([context.camera.position.x, context.camera.position.z], [11, 22]);
    assert.equal(hideGroundMap.hidden, false);
    assert.equal(updated, 1);
    elements['ground-map-locate'].listeners.click();
    failure({ code: 1 });
    assert.match(messages.pop(), /denied/);
    elements['btn-my-location'].listeners.click();
    vm.runInContext('resetGroundMapLocation()', context);
    success({ coords: { latitude: 1, longitude: 103 } });
    assert.equal(updated, 1, 'Cancelled GPS results must not move the camera');
    assert.equal(locations.length, 1, 'Cancelled GPS results must not replace the pin');
    context.window.isSecureContext = false;
    elements['btn-my-location'].listeners.click();
    assert.match(messages.pop(), /HTTPS/);
});

test('floor layers inherit spatial containment, keep unassigned meshes, and preserve mesh visibility', () => {
    const elements = Object.fromEntries(['model-transparency', 'model-transparency-value', 'model-layers', 'model-element-types',
        'model-floors-tab', 'model-types-tab', 'btn-show-all', 'btn-isolate']
        .map(id => [id, new Element()]));
    elements['model-floors-tab'].setAttribute('aria-controls', 'model-layers');
    elements['model-types-tab'].setAttribute('aria-controls', 'model-element-types');
    elements['btn-isolate'].classList = { remove() {} };
    const model = new Group();
    const material = { opacity: .7 };
    const meshes = [12, 13, 21, 99].map(id => ({ isMesh: true, visible: true, userData: { expressID: id }, material }));
    meshes.forEach(mesh => model.add(mesh));
    const context = vm.createContext({
        document: { getElementById: id => elements[id], createElement: () => new Element(), createTextNode: text => ({ text }) },
        THREE: { Group }, currentIfcModel: model,
        explorerTree: { children: [
            { id: 10, type: 'IfcBuildingStorey', name: 'Level 1', children: [
                { id: 11, type: 'IfcSpace', children: [
                    { id: 12, type: 'IfcBeam', children: [] }, { id: 13, type: 'IfcColumn', children: [] }
                ] }
            ] },
            { id: 20, type: 'IFCBUILDINGSTOREY', name: 'Level 2', children: [{ id: 21, type: 'IFCBEAM', children: [] }] }
        ] },
        sharedDefaultMaterial: material, selectedMaterial: { opacity: .9 }, colorByMaterials: [],
        selectedOriginalMaterials: new Map(), statusPlaybackMaterials: new Map(), statusPlaybackOriginals: new Map()
    });
    const start = page.indexOf('        let modelTransparency =');
    const end = page.indexOf('        const loadingOverlay', start);
    vm.runInContext(page.slice(start, end), context);
    vm.runInContext('buildFloorLayers()', context);
    assert.deepEqual(model.children.map(group => group.name), ['Level 1', 'Level 2', 'Unassigned / Other']);
    const checkbox = elements['model-layers'].children[0].children[0];
    checkbox.checked = false;
    checkbox.listeners.change();
    assert.equal(model.children[0].visible, false);
    assert.equal(vm.runInContext('getModelMeshes(true).length', context), 2);
    meshes[0].visible = false;
    checkbox.checked = true;
    checkbox.listeners.change();
    assert.equal(meshes[0].visible, false, 'Floor toggle must not undo playback or isolation visibility');
    assert.equal(vm.runInContext('getModelMeshes().length', context), 4);
    const typeRows = elements['model-element-types'].children;
    assert.deepEqual(typeRows.map(row => row.children[1].text), ['Beam (2)', 'Column (1)', 'Unknown (1)']);
    const beamCheckbox = typeRows[0].children[0];
    beamCheckbox.checked = false;
    beamCheckbox.listeners.change();
    assert.equal(vm.runInContext('getModelMeshes(true).length', context), 2);
    checkbox.checked = false;
    checkbox.listeners.change();
    assert.equal(vm.runInContext('getModelMeshes(true).length', context), 1);
    checkbox.checked = true;
    checkbox.listeners.change();
    assert.equal(vm.runInContext('getModelMeshes(true).length', context), 2, 'Showing a floor must not reveal hidden types');
    assert.equal(meshes[0].visible, false, 'Type filters must not overwrite isolation/playback visibility');
    elements['model-types-tab'].listeners.click();
    assert.equal(elements['model-layers'].hidden, true);
    assert.equal(elements['model-element-types'].hidden, false);
    assert.equal(elements['model-types-tab'].getAttribute('aria-selected'), 'true');
    elements['model-types-tab'].listeners.keydown({ key: 'ArrowLeft', preventDefault() {} });
    assert.equal(elements['model-layers'].hidden, false);
    assert.equal(elements['model-element-types'].hidden, true);
    assert.equal(elements['model-floors-tab'].focused, true);

    for (const value of ['0', '65', '100']) {
        elements['model-transparency'].listeners.input({ target: { value } });
        assert.equal(material.opacity, Number(value) / 100);
        assert.equal(elements['model-transparency-value'].textContent, `${value}%`);
    }
    const futureMaterial = { opacity: 1 };
    context.futureMaterial = futureMaterial;
    vm.runInContext('applyMaterialTransparency(futureMaterial)', context);
    assert.equal(futureMaterial.opacity, 1, 'New coloring materials inherit current opacity');

    checkbox.checked = false;
    checkbox.listeners.change();
    context.clearSelection = () => {};
    context.isIsolated = true;
    const showAllStart = page.indexOf("        document.getElementById('btn-show-all').addEventListener");
    const showAllEnd = page.indexOf("        document.getElementById('color-by-select').addEventListener", showAllStart);
    vm.runInContext(page.slice(showAllStart, showAllEnd), context);
    elements['btn-show-all'].listeners.click();
    assert.equal(checkbox.checked, true);
    assert.ok(model.children.every(group => group.visible));
    assert.ok(meshes.every(mesh => mesh.visible));
    assert.equal(beamCheckbox.checked, true);
    assert.equal(vm.runInContext('getModelMeshes(true).length', context), 4);
    assert.equal(context.isIsolated, false);
    vm.runInContext('buildFloorLayers()', context);
    assert.equal(model.children.length, 3, 'Rebuilding layers must replace old floor groups');
    assert.equal(vm.runInContext('getModelMeshes().length', context), 4);
});

test('Explorer group labels select all descendant model elements, including through filtered or collapsed branches', () => {
    const leaf = (id, name) => ({ id, name, type: 'IFCWALL', children: [] });
    const assembly = {
        id: 40, name: '8K1F1', type: 'IFCELEMENTASSEMBLY',
        children: [{ name: 'Wall (2)', children: [leaf(41, 'Wall A'), leaf(42, 'Wall B')] }]
    };
    const tree = { name: 'model.ifc', children: [{ name: 'Building (1)', children: [
        { id: 10, name: 'Undefined', type: 'IFCBUILDING', children: [{ name: 'BuildingStorey (1)', children: [
            { id: 20, name: 'Undefined', type: 'IFCBUILDINGSTOREY', children: [
                { name: 'ElementAssembly (2)', children: [assembly, {
                    id: 50, name: '8K1F2', type: 'IFCELEMENTASSEMBLY', children: [leaf(51, 'Wall C')]
                }] }
            ] }
        ] }] }
    ] }] };
    const explorerTreeElement = new Element(), search = { value: '' };
    const selected = [], properties = [];
    const meshes = [40, 41, 42, 51, 99].map(id => ({ userData: { expressID: id } }));
    const context = vm.createContext({
        explorerTree: tree, explorerTreeElement, explorerSearch: search, currentModelID: 0,
        document: { createElement: tag => new Element(tag) },
        getModelMeshes: () => meshes,
        clearSelection: () => { selected.length = 0; properties.length = 0; },
        addMeshToSelection: mesh => selected.push(mesh.userData.expressID),
        showElementProperties: (model, id) => properties.push([model, id])
    });
    const start = page.indexOf('        function renderExplorer()');
    const end = page.indexOf('        function refreshExplorer()', start);
    vm.runInContext(page.slice(start, end), context);
    vm.runInContext('renderExplorer()', context);
    const buttons = [];
    const expand = element => {
        if (element.tag === 'details') { element.open = true; element.listeners.toggle(); }
        if (element.tag === 'button') buttons.push(element);
        element.children.forEach(expand);
    };
    expand(explorerTreeElement);
    const click = button => button.listeners.click({ preventDefault() {}, stopPropagation() {} });
    for (const name of ['Building (1)', 'BuildingStorey (1)', 'ElementAssembly (2)']) {
        click(buttons.find(button => button.textContent === name));
        assert.deepEqual(selected, [40, 41, 42, 51], name);
        assert.deepEqual(properties, [], 'Synthetic group labels must not request properties for an undefined ID');
    }
    for (const button of buttons.filter(button => button.textContent === 'Undefined')) {
        click(button);
        assert.deepEqual(selected, [40, 41, 42, 51]);
        assert.equal(properties.length, 1);
    }
    click(buttons.find(button => button.textContent === '8K1F1'));
    assert.deepEqual(selected, [40, 41, 42]);
    assert.deepEqual(properties, [[0, 40]]);
    click(buttons.find(button => button.textContent === 'Wall A'));
    assert.deepEqual(selected, [41]);

    search.value = 'Wall A';
    vm.runInContext('renderExplorer()', context);
    buttons.length = 0;
    expand(explorerTreeElement);
    click(buttons.find(button => button.textContent === '8K1F1'));
    assert.deepEqual(selected, [40, 41, 42], 'Search must not limit the contents selected for a group');
});

test('map simulation switches to interactive ground map and uses one play/stop toggle', () => {
    const elements = Object.fromEntries(['btn-map-sim-play', 'map-sim-icon', 'main-dashboard', 'left-panel', 'right-panel']
        .map(id => [id, new Element()]));
    const classes = new Set();
    elements['main-dashboard'].classList = { add: name => classes.add(name), remove: name => classes.delete(name) };
    elements['left-panel'].getBoundingClientRect = () => classes.size
        ? { width: 0, height: 0 } : { width: 340, height: 700, right: 360 };
    elements['right-panel'].getBoundingClientRect = () => classes.size
        ? { width: 0, height: 0 } : { width: 360, height: 700, left: 1060 };
    const anchors = [], starts = [], map = {};
    let running = false, available = true, visible = false, mode = 'overlay';
    const target = { x: 25, z: 80 };
    const groundMapLayer = { value: 'Satellite' }, groundMapMode = { value: 'overlay' }, hideGroundMap = { hidden: true };
    const context = vm.createContext({
        document: {
            getElementById: id => elements[id] ?? null,
            querySelector: () => ({ getBoundingClientRect: () => ({ bottom: 114 }) })
        },
        window: { innerWidth: 1440 },
        mapVehicleSimulation: {
            get running() { return running; },
            start(map, options) { running = true; starts.push({ map, options }); },
            stop() { running = false; }
        },
        groundMap: {
            get visible() { return visible; },
            get mode() { return mode; },
            get interactiveMap() { return map; },
            setMode(value) { mode = value; return true; },
            show(anchor, layer) { anchors.push({ ...anchor, layer }); visible = available; return available; }
        },
        controls: { target },
        groundMapLayer, groundMapMode, hideGroundMap, groundMapLayers: {}, groundMapTools: {},
        stopWalkMode() {}, stopVehicleSimulation() {}, resetGroundMapLocation() {},
        updateGroundMapAttribution() {}, updateGroundMapLinks() {}, showToast() {}
    });
    const start = page.indexOf("        const simulationPlay =");
    const end = page.indexOf('        function updateGroundMapLinks()', start);
    vm.runInContext(page.slice(start, end), context);
    vm.runInContext('stopMapSimulation()', context);
    assert.equal(elements['map-sim-icon'].textContent, '▶');
    assert.equal(elements['btn-map-sim-play'].getAttribute('aria-pressed'), 'false');
    elements['btn-map-sim-play'].listeners.click();
    assert.deepEqual(anchors[0], { lat: 1.3521, lng: 103.8198, x: 25, z: 80, layer: 'Satellite' });
    assert.equal(groundMapMode.value, 'interactive');
    assert.equal(groundMapLayer.value, 'Satellite');
    assert.equal(hideGroundMap.hidden, false);
    assert.equal(running, true);
    assert.equal(elements['map-sim-icon'].textContent, '■');
    assert.equal(elements['btn-map-sim-play'].getAttribute('aria-label'), 'Stop map vehicle simulation');
    assert.equal(starts[0].map, map);
    assert.deepEqual(Array.from(starts[0].options.paddingTopLeft), [410, 169]);
    assert.deepEqual(Array.from(starts[0].options.paddingBottomRight), [430, 70]);
    elements['btn-map-sim-play'].listeners.click();
    assert.equal(starts.length, 1, 'Clicking Stop must not restart the simulation');
    assert.equal(running, false);
    assert.equal(elements['map-sim-icon'].textContent, '▶');
    assert.equal(elements['btn-map-sim-play'].getAttribute('aria-label'), 'Play map vehicle simulation');
    context.window.innerWidth = 390;
    elements['btn-map-sim-play'].listeners.click();
    assert.ok(classes.has('map-simulation-clear-panels'), 'Narrow screens temporarily hide obstructing panels');
    assert.deepEqual(Array.from(starts[1].options.paddingTopLeft), [70, 169]);
    assert.deepEqual(Array.from(starts[1].options.paddingBottomRight), [70, 70]);
    elements['btn-map-sim-play'].listeners.click();
    assert.equal(classes.size, 0, 'Stopping restores the panels');
    visible = false;
    available = false;
    elements['btn-map-sim-play'].listeners.click();
    assert.equal(starts.length, 2, 'Failed ground map initialization must not start a vehicle');
    assert.equal(elements['btn-map-sim-play'].getAttribute('aria-pressed'), 'false');
    assert.equal(elements['map-sim-icon'].textContent, '▶');
});

test('ground map settings apply the selected mode using the displayed default coordinates', () => {
    const ids = ['map-lat', 'map-lng', 'map-x', 'map-z'];
    const fields = Object.fromEntries(ids.map(id => {
        const tag = page.match(new RegExp(`<input\\b[^>]*\\bid="${id}"[^>]*>`))?.[0];
        assert.ok(tag, `Missing ${id} input`);
        const value = tag.match(/\bvalue="([^"]+)"/)?.[1];
        assert.ok(value !== undefined, `${id} must have an actual value, not just a placeholder`);
        return [id, { valueAsNumber: Number(value) }];
    }));
    const mode = new Element();
    mode.value = 'interactive';
    const form = new Element();
    let activeMode = 'overlay', applied;
    const context = vm.createContext({
        document: { getElementById: id => id === 'map-settings' ? form : fields[id] },
        groundMapMode: mode,
        groundMap: {
            setMode(value) { activeMode = value; return true; },
            show(anchor, layer) { applied = { ...anchor, layer, mode: activeMode }; return true; },
            get visible() { return false; }
        },
        groundMapLayer: { value: 'Street' },
        hideGroundMap: {}, groundMapLayers: {}, groundMapTools: {},
        stopWalkMode() {}, stopMapSimulation() {}, stopVehicleSimulation() {}, resetGroundMapLocation() {},
        updateGroundMapAttribution() {}, updateGroundMapLinks() {}, updateSiteviewButton() {}
    });
    const start = page.indexOf("        groundMapMode.addEventListener('change'");
    const end = page.indexOf("        hideGroundMap.addEventListener('click'", start);
    assert.ok(start >= 0 && end > start);
    vm.runInContext(page.slice(start, end), context);
    mode.listeners.change();
    form.listeners.submit({ preventDefault() {} });
    assert.deepEqual(applied, { lat: 1.3521, lng: 103.8198, x: 0, z: 0, layer: 'Street', mode: 'interactive' });
});

test('walk mode spawns near a selected element and supports movement between model levels', () => {
    class Vector {
        constructor(x = 0, y = 0, z = 0) { Object.assign(this, { x, y, z }); }
        set(x, y, z) { Object.assign(this, { x, y, z }); return this; }
        copy(other) { Object.assign(this, other); return this; }
        add(other) { this.x += other.x; this.y += other.y; this.z += other.z; return this; }
        multiplyScalar(value) { this.x *= value; this.y *= value; this.z *= value; return this; }
    }
    class Model {
        visible = true;
        children = [{ isMesh: true, visible: true, children: [], parent: this, bounds: {
            min: { x: 0.5, y: 0, z: 0.5 }, max: { x: 1, y: 1, z: 1 }
        } }];
        updateMatrixWorld() {}
        traverse(fn) { fn(this); this.children.forEach(fn); }
    }
    class Box {
        setFromObject(object) { this.bounds = object.bounds; return this; }
        isEmpty() { return false; }
        getCenter(vector) {
            const { min, max } = this.bounds || { min: { x: -1, y: 0, z: -1 }, max: { x: 1, y: 3, z: 1 } };
            return vector.set((min.x + max.x) / 2, (min.y + max.y) / 2, (min.z + max.z) / 2);
        }
        getSize(vector) {
            const { min, max } = this.bounds || { min: { x: -1, y: 0, z: -1 }, max: { x: 1, y: 3, z: 1 } };
            return vector.set(max.x - min.x, max.y - min.y, max.z - min.z);
        }
        get min() { return this.bounds?.min || { x: -1, y: 0, z: -1 }; }
        get max() { return this.bounds?.max || { x: 1, y: 3, z: 1 }; }
    }
    let missingFloor = false;
    class Raycaster {
        set(origin, direction) { this.origin = origin; this.direction = direction; }
        intersectObjects() {
            if (missingFloor && this.direction.y < -0.5) return [];
            return this.direction.y < -0.5
                ? [{ point: { x: this.origin.x, y: 0, z: this.origin.z }, face: { normal: { y: 1 } } }]
                : [];
        }
    }

    const ids = ['walk-panel', 'walk-status', 'btn-walk', 'walk-joystick', 'walk-joystick-knob', 'walk-exit',
        'walk-level-down', 'walk-level-up', 'walk-level-label'];
    const elements = Object.fromEntries(ids.map(id => [id, new Element()]));
    elements['walk-joystick-knob'].style = {};
    const camera = {
        position: new Vector(),
        rotation: { set() {}, order: '' },
        getWorldDirection(vector) { return vector.set(0, 0, -1); }
    };
    const listeners = {};
    const context = vm.createContext({
        document: {
            getElementById: id => elements[id],
            addEventListener: (name, handler) => { listeners[`document:${name}`] = handler; },
            pointerLockElement: null,
            exitPointerLock() {}
        },
        window: { addEventListener: (name, handler) => { listeners[name] = handler; } },
        container: { addEventListener() {}, classList: { add() {}, remove() {} } },
        renderer: { domElement: { requestPointerLock() {}, setPointerCapture() {} } },
        camera,
        controls: { target: new Vector(), enabled: true, update() {} },
        currentIfcModel: new Model(),
        selectedMeshes: new Map([[1, null]]),
        floorLayers: [
            { group: { name: 'Level 1', visible: true, bounds: { min: { x: -1, y: 0, z: -1 }, max: { x: 1, y: 2, z: 1 } } } },
            { group: { name: 'Level 2', visible: true, bounds: { min: { x: -1, y: 3, z: -1 }, max: { x: 1, y: 5, z: 1 } } } }
        ],
        groundMap: { visible: false, mode: 'overlay' },
        selectionMode: 'single',
        stopMapSimulation() {}, stopVehicleSimulation() {}, showToast() {},
        THREE: { Vector3: Vector, Box3: Box, Raycaster },
        updateGroundMapAttribution() {}
    });
    const start = page.indexOf('        const walkPanel =');
    const end = page.indexOf('        const guidToMeshMap =', start);
    assert.ok(start >= 0 && end > start);
    context.selectedMeshes.set(1, context.currentIfcModel.children[0]);
    vm.runInContext(page.slice(start, end), context);

    elements['btn-walk'].listeners.click();
    assert.equal(elements['walk-panel'].hidden, false);
    assert.equal(context.controls.enabled, false);
    assert.equal(camera.position.y, 1.65);
    assert.ok(Math.hypot(camera.position.x - 0.75, camera.position.z - 0.75) < 0.2, 'Spawn near the selected element');
    assert.equal(elements['walk-level-label'].textContent, 'Level 1 (1/2)');
    assert.equal(elements['walk-level-down'].disabled, true);
    elements['walk-level-up'].listeners.click();
    assert.equal(camera.position.y, 4.65);
    assert.equal(elements['walk-level-label'].textContent, 'Level 2 (2/2)');
    elements['walk-level-down'].listeners.click();
    assert.equal(camera.position.y, 1.65);
    const spawnZ = camera.position.z;
    listeners.keydown({ code: 'KeyW', target: { closest: () => null }, preventDefault() {} });
    vm.runInContext('updateWalkMode(100); updateWalkMode(200)', context);
    assert.ok(Math.abs(camera.position.z - (spawnZ - 0.15)) < 1e-9);
    missingFloor = true;
    vm.runInContext('updateWalkMode(300)', context);
    assert.ok(Math.abs(camera.position.z - (spawnZ - 0.3)) < 1e-9, 'Continue moving when no floor is detected');
    assert.equal(camera.position.y, 1.65, 'Keep the entry height instead of falling');
    listeners.keyup({ code: 'KeyW' });
    listeners.keydown({ code: 'KeyE', target: { closest: () => null }, preventDefault() {} });
    vm.runInContext('updateWalkMode(400)', context);
    assert.ok(camera.position.y > 1.65, 'E moves to higher levels');
    const upperHeight = camera.position.y;
    listeners.keyup({ code: 'KeyE' });
    listeners.keydown({ code: 'KeyQ', target: { closest: () => null }, preventDefault() {} });
    vm.runInContext('updateWalkMode(500)', context);
    assert.ok(camera.position.y < upperHeight, 'Q moves to lower levels');
    elements['walk-exit'].listeners.click();
    assert.equal(elements['walk-panel'].hidden, true);
    assert.equal(context.controls.enabled, true);
});

test('interactive map gestures do not select model elements', () => {
    const listeners = {};
    const areaSelectBox = { style: {} };
    const context = vm.createContext({
        window: { addEventListener: (name, handler) => { listeners[name] = handler; } },
        selectionMode: 'area', currentIfcModel: {}, walkState: { active: false }, areaSelectBox,
        doAreaSelect() { assert.fail('Map gestures must not select model elements'); }
    });
    const start = page.indexOf('        let pointerDownPos =');
    const end = page.indexOf('        function doAreaSelect(', start);
    assert.ok(start >= 0 && end > start);
    vm.runInContext(page.slice(start, end), context);
    const target = { closest: selector => selector.includes('#interactive-ground-map') };
    const event = { target, button: 0, clientX: 10, clientY: 10, preventDefault() { assert.fail('Map gesture was prevented'); } };
    listeners.pointerdown(event);
    listeners.pointerup(event);
    assert.notEqual(areaSelectBox.style.display, 'block');
});

test('SitePulse module scripts parse', () => {
    for (const [, attributes, source] of page.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/gi)) {
        if (/\bsrc=|type=["']importmap/i.test(attributes)) continue;
        const withoutImports = source.replace(/^\s*import[\s\S]*?from\s*['"][^'"]+['"];?/gm, '');
        assert.doesNotThrow(() => new vm.Script(withoutImports));
    }
});
