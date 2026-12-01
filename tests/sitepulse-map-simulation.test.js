import assert from 'node:assert/strict';
import test from 'node:test';
import { createMapSimulation } from '../pages/sitepulse/sitepulse-map-simulation.js';
import { ROAD_ROUTE } from '../pages/sitepulse/sitepulse-map-route.js';

test('Leaflet vehicle follows the road and stops before the off-road end pin', () => {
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
        circleMarker(point, options) {
            const marker = { point, options, addTo() { return this; }, bindPopup(content) { this.popup = content; return this; } };
            markers.push(marker);
            return marker;
        },
        divIcon(options) { return options; }
    };
    const simulation = createMapSimulation(L);
    simulation.start(map);
    const roadEnd = ROAD_ROUTE.at(-1), vehicle = markers[3], travelled = lines[3];
    assert.ok(ROAD_ROUTE.length > 10, 'The road route has intermediate points');
    assert.deepEqual(map.bounds, [start, ...ROAD_ROUTE, end]);
    assert.deepEqual(lines[0].points, ROAD_ROUTE);
    assert.deepEqual(lines[1].points, [start, ROAD_ROUTE[0]]);
    assert.deepEqual(lines[2].points, [roadEnd, end]);
    assert.ok(lines[2].options.dashArray, 'The gap to B is distinguished from the road route');
    assert.ok(travelled.options.weight > lines[0].options.weight);
    assert.match(markers[0].popup, /Start.*1\.372119.*103\.853072/);
    assert.match(markers[1].popup, /End.*1\.3521.*103\.8198.*567 m/);
    assert.deepEqual(markers[2].point, roadEnd);
    assert.deepEqual(vehicle.point, start);
    assert.equal(vehicle.options.interactive, false, 'The vehicle must not block clicks on the start pin');
    simulation.update(0);
    for (let time = 100; time <= 30000; time += 100) simulation.update(time);
    assert.ok(travelled.points.length > 2, 'The travelled line retains the road bends');
    assert.deepEqual(travelled.points.slice(0, -1), [start, ...ROAD_ROUTE].slice(0, travelled.points.length - 1));
    assert.deepEqual(travelled.points.at(-1), vehicle.point);
    const metres = ([lat1, lng1], [lat2, lng2]) => {
        const rad = Math.PI / 180;
        const dLat = (lat2 - lat1) * rad, dLng = (lng2 - lng1) * rad;
        const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLng / 2) ** 2;
        return 12742000 * Math.asin(Math.sqrt(a));
    };
    const length = points => points.slice(1).reduce((sum, point, i) => sum + metres(points[i], point), 0);
    assert.ok(Math.abs(length(travelled.points) / length([start, ...ROAD_ROUTE]) - 0.5) < 1e-6,
        'Half the elapsed time covers half the route distance, regardless of segment lengths');
    assert.equal(simulation.update(300000), false, 'A suspended tab must not jump to the end');
    let completed = false;
    for (let time = 300100; time <= 329900; time += 100) completed = simulation.update(time);
    assert.equal(completed, true);
    assert.equal(simulation.running, false);
    assert.ok(vehicle.point.every((value, i) => Math.abs(value - roadEnd[i]) < 1e-10));
    assert.notDeepEqual(vehicle.point, end, 'The vehicle does not travel over the dashed gap');
    assert.equal(simulation.visible, true);
    assert.equal(groups[0].removed, undefined, 'Completed route stays visible');
    simulation.start(map);
    assert.equal(groups[0].removed, true, 'Restart removes the previous route');
    simulation.stop();
    assert.equal(groups[1].removed, true);
    assert.equal(simulation.running, false);
    assert.equal(simulation.visible, false);
});
