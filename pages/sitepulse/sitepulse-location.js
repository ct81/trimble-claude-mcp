import { getMapLinks } from './sitepulse-ground-map.js';

const pinMarkup = '<span class="location-pin-pulse"></span><span class="location-pin-head"></span>';

export function createLocationInfo({ lat, lng, accuracy }) {
    const info = document.createElement('section');
    info.className = 'location-info';
    const heading = document.createElement('strong');
    heading.textContent = 'Your location';
    const details = document.createElement('dl');
    for (const [label, value] of [
        ['Latitude', lat.toFixed(6)],
        ['Longitude', lng.toFixed(6)],
        ['Accuracy', Number.isFinite(accuracy) && accuracy >= 0 ? `${Math.round(accuracy)} m` : 'Not available']
    ]) {
        const term = document.createElement('dt');
        term.textContent = label;
        const description = document.createElement('dd');
        description.textContent = value;
        details.append(term, description);
    }
    const link = document.createElement('a');
    link.textContent = 'Open Street View';
    link.href = getMapLinks({ lat, lng }, 17).streetView;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    info.append(heading, details, link);
    return info;
}

export function updateLocationMarker(L, map, marker, location) {
    if (!marker) {
        marker = L.marker(location, {
            icon: L.divIcon({
                className: 'location-marker',
                html: pinMarkup,
                iconSize: [36, 44],
                iconAnchor: [18, 44],
                popupAnchor: [0, -44]
            }),
            title: 'Your location - click for details',
            alt: 'Your location',
            keyboard: true
        }).addTo(map);
    } else {
        marker.setLatLng(location);
    }
    marker.bindPopup(createLocationInfo(location));
    return marker;
}

export function createGroundLocationPin(THREE, groundMap, groundY, controls) {
    const overlay = document.createElement('div');
    overlay.id = 'ground-location-pin';
    overlay.hidden = true;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'location-marker';
    button.innerHTML = pinMarkup;
    button.setAttribute('aria-label', 'Your location - click for details');
    button.setAttribute('aria-expanded', 'false');
    const popup = document.createElement('div');
    popup.className = 'ground-location-popup';
    popup.hidden = true;
    button.addEventListener('click', event => {
        event.stopPropagation();
        popup.hidden = !popup.hidden;
        button.setAttribute('aria-expanded', String(!popup.hidden));
    });
    // Keep pin and popup gestures out of model selection and camera controls.
    for (const event of ['pointerdown', 'pointerup', 'wheel']) {
        overlay.addEventListener(event, event => event.stopPropagation());
    }
    overlay.append(button, popup);
    document.body.append(overlay);
    const position = new THREE.Vector3();
    let location, marker, markerMap, renderedLocation;
    return {
        setLocation(value) {
            location = value;
            popup.replaceChildren(createLocationInfo(location));
        },
        update(camera) {
            overlay.hidden = true;
            const map = groundMap.interactiveMap;
            if (map !== markerMap || !groundMap.visible) {
                if (marker) marker.remove();
                marker = null;
                markerMap = map;
            }
            if (!location || !groundMap.visible) return;
            if (map) {
                if (!marker || renderedLocation !== location) {
                    marker = updateLocationMarker(globalThis.L, map, marker, location);
                    renderedLocation = location;
                }
                return;
            }
            const { x, z } = groundMap.fromLatLng(location, controls.target);
            camera.updateMatrixWorld();
            position.set(x, groundY, z).project(camera);
            if (position.z < -1 || position.z > 1 || Math.abs(position.x) > 1 || Math.abs(position.y) > 1) return;
            overlay.style.left = `${(position.x + 1) * window.innerWidth / 2}px`;
            overlay.style.top = `${(1 - position.y) * window.innerHeight / 2}px`;
            overlay.hidden = false;
        }
    };
}
