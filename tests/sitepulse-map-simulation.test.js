import assert from 'node:assert/strict';
import test from 'node:test';
import { createMapSimulation } from '../pages/sitepulse/sitepulse-map-simulation.js';

test('Leaflet vehicle moves from start to end with pins and a growing travelled line', () => {
    const start = [1.372119, 103.853072], end = [1.3521, 103.8198];
    const lines = [], markers = [], groups = [];
    const map = {
        fitBounds(bounds, options) { this.bounds = bounds; this.fitOptions = options; },
        removeLayer(group) { group.removed = true; }
    };
    const L = {
        layerGroup() {
            const group = { addTo(target) { assert.equal(target, map); return this; } };
            groups.push(group);
            return group;
        },
        polyline(points, options) {
            const line = { points, options, addTo() { return this; }, setLatLngs(points) { this.points = points; } };
            lines.push(line);
            return line;
        },
        marker(point, options) {
            const marker = {
                point, options, addTo() { return this; },
                bindPopup(content) { this.popup = content; return this; },
                setLatLng(point) { this.point = point; }
            };
            markers.push(marker);
            return marker;
        },
        divIcon(options) { return options; }
    };
    const simulation = createMapSimulation(L);
    simulation.start(map);
    assert.deepEqual(map.bounds, [start, end]);
    assert.deepEqual(lines[0].points, [start, end]);
    assert.ok(lines[1].options.weight > lines[0].options.weight);
    assert.match(markers[0].popup, /Start.*1\.372119.*103\.853072/);
    assert.match(markers[1].popup, /End.*1\.3521.*103\.8198/);
    assert.deepEqual(markers[2].point, start);
    assert.equal(markers[2].options.interactive, false, 'The vehicle must not block clicks on the start pin');
    simulation.update(0);
    for (let time = 100; time <= 30000; time += 100) simulation.update(time);
    const midpoint = start.map((value, i) => (value + end[i]) / 2);
    assert.ok(markers[2].point.every((value, i) => Math.abs(value - midpoint[i]) < 1e-10));
    assert.deepEqual(lines[1].points, [start, markers[2].point]);
    assert.equal(simulation.update(300000), false, 'A suspended tab must not jump to the end');
    let completed = false;
    for (let time = 300100; time <= 329900; time += 100) completed = simulation.update(time);
    assert.equal(completed, true);
    assert.equal(simulation.running, false);
    assert.deepEqual(markers[2].point, end);
    assert.equal(groups[0].removed, undefined, 'Completed route stays visible');
    simulation.start(map);
    assert.equal(groups[0].removed, true, 'Restart removes the previous route');
    simulation.stop();
    assert.equal(groups[1].removed, true);
    assert.equal(simulation.running, false);
});
