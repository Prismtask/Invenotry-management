(async function () {
  'use strict';

  // One place for the room data, in metres: floor width, floor length, ceiling height.
  // Openings: north/south walls measure from the west corner, east/west walls from the north corner.
  // The markup carries matching fallback text for when scripts are off.
  var ROOMS = {
    warehouse: {
      name: 'warehouse', w: 6.07, l: 8.05, h: 4.2,
      view: { yaw: -35, pitch: -24 },
      openings: [
        { side: 'north', from: 0.535, to: 5.535, h: 3.8, type: 'garage' },
        { side: 'south', from: 4.8, to: 5.7, h: 2.1, type: 'door' }
      ],
      cabinet: null
    },
    training: {
      name: 'training room', w: 2.04, l: 9.6, h: 3.5,
      view: { yaw: 35, pitch: -24 },
      openings: [
        { side: 'west', from: 8.4, to: 9.3, h: 2.1, type: 'door' }
      ],
      cabinet: { side: 'east', depth: 0.5, from: 3.7, to: 9.3, h: 3.3, topGap: 0.2, sections: 6, levels: [{ key: 'A', name: 'upper', h: 2.2 }, { key: 'B', name: 'lower', h: 1.1 }], shelves: 'upper 3 (top largest), lower 2' },
      table: { side: 'east', depth: 0.6, from: 0.15, to: 3.7, h: 0.78, drawer: { from: 0.15, to: 1.0, h: 0.65 } }
    }
  };

  var NBSP = '\u00A0';
  var SVG_NS = 'http://www.w3.org/2000/svg';

  // Stock register, one record per product line. `project` holds the project number or null.
  // `zone` places the line for the 3D locator: a cabinet door, the table, or a floor spot in metres.
  var ITEMS = [
    { id: 'w1', room: 'warehouse', name: 'Camping kits', qty: 24, authorizer: 'Siti', project: null, zone: { type: 'floor', x: 1.5, z: 1.2 } },
    { id: 'w2', room: 'warehouse', name: 'Tent frames', qty: 8, authorizer: 'Siti', project: 'PRJ-104', zone: { type: 'floor', x: 2.9, z: 1.9 } },
    { id: 'w3', room: 'warehouse', name: 'Safety helmets', qty: 60, authorizer: 'Daniel', project: null, zone: { type: 'floor', x: 4.3, z: 3.2 } },
    { id: 'w4', room: 'warehouse', name: 'First aid boxes', qty: 12, authorizer: 'Aina', project: null, zone: { type: 'floor', x: 4.6, z: 4.9 } },
    { id: 'w5', room: 'warehouse', name: 'Standing banners', qty: 6, authorizer: 'Daniel', project: 'PRJ-097', zone: { type: 'floor', x: 1.3, z: 4.4 } },
    { id: 't1', room: 'training', name: 'VXOW speaker sets', qty: 6, authorizer: 'Aina', project: null, zone: { type: 'cabinet', level: 'A', bay: 1 } },
    { id: 't2', room: 'training', name: 'Canon ink cartridges', qty: 18, authorizer: 'Daniel', project: 'PRJ-112', zone: { type: 'cabinet', level: 'B', bay: 1 } },
    { id: 't3', room: 'training', name: 'Network cables', qty: 40, authorizer: 'Siti', project: null, zone: { type: 'cabinet', level: 'A', bay: 4 } },
    { id: 't4', room: 'training', name: 'A4 paper reams', qty: 25, authorizer: 'Aina', project: 'PRJ-112', zone: { type: 'cabinet', level: 'B', bay: 5 } },
    { id: 't5', room: 'training', name: 'Records files', qty: 14, authorizer: 'Daniel', project: null, zone: { type: 'table' } },
    { id: 't6', room: 'training', name: 'Masking tape', qty: 9, authorizer: 'Siti', project: null, zone: { type: 'cabinet', level: 'B', bay: 3 } },
    { id: 't7', room: 'training', name: 'Tripod stands', qty: 4, authorizer: 'Aina', project: 'PRJ-097', zone: { type: 'cabinet', level: 'A', bay: 2 } }
  ];

  // Storage: served over http(s), the register reads and writes the MySQL database through
  // the PHP API (api/items.php). Opened straight from disk, additions, edits and deletions
  // are kept as a small patch in this browser's localStorage.
  var STORED_KEY = 'dkim-inventory-items-v1';
  var EDITS_KEY = 'dkim-inventory-edits-v1';
  var DELETED_KEY = 'dkim-inventory-deleted-v1';
  var serverItems = null;
  var admin = false;
  var adminConfigured = true;
  var movementDialog = null;

  function hasServer() {
    return location.protocol === 'http:' || location.protocol === 'https:';
  }

  // Pages are served without the .php suffix (see .htaccess). Opened straight
  // from disk, keep .php so the links still resolve.
  function pageUrl(name) {
    return hasServer() ? name : name + '.php';
  }

  function loadServerItems() {
    return fetch('api/items.php', { headers: { Accept: 'application/json' } })
      .then(function (res) { return res.ok ? res.json() : null; })
      .catch(function () { return null; });
  }

  function loadSession() {
    return fetch('api/session.php', { headers: { Accept: 'application/json' } })
      .then(function (res) { return res.ok ? res.json() : null; })
      .catch(function () { return null; });
  }

  function authError() {
    var error = new Error('Admin sign-in required.');
    error.auth = true;
    return error;
  }

  function readLocalList(key) {
    try {
      var list = JSON.parse(localStorage.getItem(key) || '[]');
      return Array.isArray(list) ? list : [];
    } catch (e) {
      return [];
    }
  }

  function readLocalEdits() {
    try {
      var edits = JSON.parse(localStorage.getItem(EDITS_KEY) || '{}');
      return edits && typeof edits === 'object' && !Array.isArray(edits) ? edits : {};
    } catch (e) {
      return {};
    }
  }

  function saveLocal(item) {
    try {
      var list = readLocalList(STORED_KEY);
      list.push(item);
      localStorage.setItem(STORED_KEY, JSON.stringify(list));
    } catch (e) { /* storage unavailable; the item stays for this session */ }
  }

  function updateLocal(item) {
    try {
      localStorage.setItem(STORED_KEY, JSON.stringify(readLocalList(STORED_KEY).filter(function (x) {
        return x.id !== item.id;
      })));

      var edits = readLocalEdits();
      edits[item.id] = item;
      localStorage.setItem(EDITS_KEY, JSON.stringify(edits));

      localStorage.setItem(DELETED_KEY, JSON.stringify(readLocalList(DELETED_KEY).filter(function (id) {
        return id !== item.id;
      })));
    } catch (e) { /* storage unavailable; the change stays for this session */ }
  }

  function deleteLocal(item) {
    try {
      localStorage.setItem(STORED_KEY, JSON.stringify(readLocalList(STORED_KEY).filter(function (x) {
        return x.id !== item.id;
      })));

      var edits = readLocalEdits();
      delete edits[item.id];
      localStorage.setItem(EDITS_KEY, JSON.stringify(edits));

      var deleted = readLocalList(DELETED_KEY);
      if (deleted.indexOf(item.id) === -1) { deleted.push(item.id); }
      localStorage.setItem(DELETED_KEY, JSON.stringify(deleted));
    } catch (e) { /* storage unavailable; the change stays for this session */ }
  }

  // Seed items, locally added items, edits and deletions, merged into one register.
  function applyLocalState(baseItems) {
    var deleted = readLocalList(DELETED_KEY);
    var edits = readLocalEdits();
    var seen = {};
    var merged = [];

    baseItems.concat(readLocalList(STORED_KEY)).forEach(function (item) {
      if (seen[item.id] || deleted.indexOf(item.id) !== -1) { return; }
      seen[item.id] = true;
      merged.push(edits[item.id] || item);
    });

    Object.keys(edits).forEach(function (id) {
      if (!seen[id] && deleted.indexOf(id) === -1) {
        seen[id] = true;
        merged.push(edits[id]);
      }
    });

    return merged;
  }

  function toPayload(item) {
    return {
      id: item.id,
      room: item.room,
      name: item.name,
      serial: item.serial || null,
      qty: item.qty,
      authorizer: item.authorizer,
      project: item.project,
      zone: item.zone,
      attachment: item.attachment || null
    };
  }

  var MAX_ATTACHMENT_BYTES = 4 * 1024 * 1024;

  // Upload one file first, then save the item with the returned descriptor.
  function uploadAttachment(file) {
    var data = new FormData();
    data.append('file', file);

    return fetch('api/attachment.php', { method: 'POST', body: data })
      .then(function (res) {
        if (res.status === 401) { throw authError(); }
        if (!res.ok) { throw new Error('HTTP ' + res.status); }
        return res.json();
      })
      .then(function (body) {
        return body && body.attachment ? body.attachment : null;
      })
      .catch(function (error) {
        if (error && error.auth) { return 'auth'; }
        return null;
      });
  }

  function storeItem(item) {
    if (serverItems) {
      return fetch('api/items.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(toPayload(item))
      }).then(function (res) {
        if (res.status === 401) { throw authError(); }
        if (!res.ok) { throw new Error('HTTP ' + res.status); }
        return 'db';
      }).catch(function (error) {
        if (error && error.auth) { return 'auth'; }
        saveLocal(item);
        return 'local';
      });
    }
    saveLocal(item);
    return Promise.resolve('local');
  }

  function updateStoredItem(item) {
    if (serverItems) {
      return fetch('api/items.php?id=' + encodeURIComponent(item.id), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(toPayload(item))
      }).then(function (res) {
        if (res.status === 401) { throw authError(); }
        if (!res.ok) { throw new Error('HTTP ' + res.status); }
        return 'db';
      }).catch(function (error) {
        if (error && error.auth) { return 'auth'; }
        updateLocal(item);
        return 'local';
      });
    }
    updateLocal(item);
    return Promise.resolve('local');
  }

  function deleteStoredItem(item) {
    if (serverItems) {
      return fetch('api/items.php?id=' + encodeURIComponent(item.id), {
        method: 'DELETE'
      }).then(function (res) {
        if (res.status === 401) { throw authError(); }
        if (!res.ok) { throw new Error('HTTP ' + res.status); }
        return 'db';
      }).catch(function (error) {
        if (error && error.auth) { return 'auth'; }
        deleteLocal(item);
        return 'local';
      });
    }
    deleteLocal(item);
    return Promise.resolve('local');
  }

  function round1(n) {
    return Math.round(n * 10) / 10;
  }

  function formatSize(room) {
    return room.w + ' × ' + room.l + ' × ' + room.h + NBSP + 'm';
  }

  var STATUS_LABELS = { in_stock: 'In stock', in_use: 'In use', to_label: 'To label' };

  function statusLabel(status) {
    return STATUS_LABELS[status] || STATUS_LABELS.in_stock;
  }

  function roomLabel(room) {
    return room === 'training' ? 'Training room' : 'Warehouse';
  }

  function itemLocationLabel(item) {
    var zone = item.zone || {};
    if (zone.type === 'cabinet') { return zone.level + zone.bay; }
    if (zone.type === 'table') { return 'Table'; }
    if (zone.type === 'floor') { return 'Floor'; }
    return '';
  }

  // Recompute each row's human location label ("A2", "Table", "W1") from its zone.
  function labelItems(items) {
    var floorNo = 0;
    items.forEach(function (item) {
      if (!item.zone) { return; }
      if (item.zone.type === 'cabinet') {
        item.locLabel = item.zone.level + item.zone.bay;
      } else if (item.zone.type === 'table') {
        item.locLabel = 'Table';
      } else {
        floorNo += 1;
        item.locLabel = 'W' + floorNo;
      }
    });
  }

  // The 2D plan: walls with their openings, door swings, the garage line and the cabinet footprint.
  function buildPlan(planEl, room) {
    var floor = planEl.querySelector('.plan__room');
    if (!floor || !room.openings) { return; }

    var svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + room.w + ' ' + room.l);
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('aria-hidden', 'true');
    svg.classList.add('plan__svg');

    function line(x1, y1, x2, y2, cls) {
      var el = document.createElementNS(SVG_NS, 'line');
      el.setAttribute('x1', x1);
      el.setAttribute('y1', y1);
      el.setAttribute('x2', x2);
      el.setAttribute('y2', y2);
      el.setAttribute('class', cls);
      svg.appendChild(el);
    }

    function arc(fromX, fromY, toX, toY, radius, sweep) {
      var el = document.createElementNS(SVG_NS, 'path');
      el.setAttribute('d', 'M ' + fromX + ' ' + fromY + ' A ' + radius + ' ' + radius + ' 0 0 ' + sweep + ' ' + toX + ' ' + toY);
      el.setAttribute('class', 'plan__door');
      svg.appendChild(el);
    }

    ['north', 'south', 'west', 'east'].forEach(function (side) {
      var len = (side === 'north' || side === 'south') ? room.w : room.l;
      var holes = room.openings.filter(function (o) { return o.side === side; })
        .map(function (o) { return [o.from, o.to]; })
        .sort(function (a, b) { return a[0] - b[0]; });

      var segments = [];
      var cursor = 0;
      holes.forEach(function (hole) {
        if (hole[0] > cursor) { segments.push([cursor, hole[0]]); }
        cursor = Math.max(cursor, hole[1]);
      });
      if (cursor < len) { segments.push([cursor, len]); }

      segments.forEach(function (s) {
        if (side === 'north') { line(s[0], 0, s[1], 0, 'plan__wall'); }
        else if (side === 'south') { line(s[0], room.l, s[1], room.l, 'plan__wall'); }
        else if (side === 'west') { line(0, s[0], 0, s[1], 'plan__wall'); }
        else { line(room.w, s[0], room.w, s[1], 'plan__wall'); }
      });
    });

    room.openings.forEach(function (o) {
      var width = o.to - o.from;
      if (o.type === 'garage') {
        if (o.side === 'north') { line(o.from, 0.06, o.to, 0.06, 'plan__door'); }
        else if (o.side === 'south') { line(o.from, room.l - 0.06, o.to, room.l - 0.06, 'plan__door'); }
        return;
      }
      if (o.side === 'north' || o.side === 'south') {
        var wallY = o.side === 'north' ? 0 : room.l;
        var dir = o.side === 'north' ? 1 : -1;
        line(o.to, wallY, o.to, wallY + dir * width, 'plan__door');
        arc(o.to, wallY + dir * width, o.from, wallY, width, o.side === 'north' ? 1 : 0);
      } else {
        var wallX = o.side === 'west' ? 0 : room.w;
        var dirX = o.side === 'west' ? 1 : -1;
        line(wallX, o.to, wallX + dirX * width, o.to, 'plan__door');
        arc(wallX + dirX * width, o.to, wallX, o.from, width, o.side === 'west' ? 0 : 1);
      }
    });

    if (room.cabinet) {
      var c = room.cabinet;
      var x1 = room.w - c.depth;
      var step = (c.to - c.from) / c.sections;
      var rect = document.createElementNS(SVG_NS, 'rect');
      rect.setAttribute('x', x1);
      rect.setAttribute('y', c.from);
      rect.setAttribute('width', c.depth);
      rect.setAttribute('height', c.to - c.from);
      rect.setAttribute('class', 'plan__cab');
      svg.appendChild(rect);
      for (var i = 1; i < c.sections; i += 1) {
        line(x1, c.from + step * i, room.w, c.from + step * i, 'plan__cab');
      }
    }

    if (room.table) {
      var t = room.table;
      var tx = room.w - t.depth;
      var top = document.createElementNS(SVG_NS, 'rect');
      top.setAttribute('x', tx);
      top.setAttribute('y', t.from);
      top.setAttribute('width', t.depth);
      top.setAttribute('height', t.to - t.from);
      top.setAttribute('class', 'plan__cab');
      svg.appendChild(top);
      var drawer = document.createElementNS(SVG_NS, 'rect');
      drawer.setAttribute('x', tx);
      drawer.setAttribute('y', t.drawer.from);
      drawer.setAttribute('width', t.depth);
      drawer.setAttribute('height', t.drawer.to - t.drawer.from);
      drawer.setAttribute('class', 'plan__cab');
      svg.appendChild(drawer);
    }

    floor.classList.add('plan__room--built');
    floor.appendChild(svg);
  }

  // The 3D walls are split around each opening: side piers, a header and the door panel.
  function buildWalls3d(box, room) {
    var faceName = { north: 'back', south: 'front', west: 'left', east: 'right' };

    room.openings.forEach(function (o) {
      var face = box.querySelector('.face--' + faceName[o.side]);
      if (!face) { return; }

      var len = (o.side === 'north' || o.side === 'south') ? room.w : room.l;
      var a;
      if (o.side === 'north') { a = o.from; }
      else if (o.side === 'south') { a = room.w - o.to; }
      else if (o.side === 'west') { a = room.l - o.to; }
      else { a = o.from; }
      var ow = o.to - o.from;

      face.classList.add('face--split');

      function panel(left, width, top, height, cls) {
        var p = document.createElement('span');
        p.className = 'wall-panel ' + cls;
        p.style.left = (left / len) * 100 + '%';
        p.style.width = (width / len) * 100 + '%';
        p.style.top = (top / room.h) * 100 + '%';
        p.style.height = (height / room.h) * 100 + '%';
        face.appendChild(p);
      }

      panel(0, a, 0, room.h, 'wall-panel--plain');
      panel(a + ow, len - a - ow, 0, room.h, 'wall-panel--plain');
      panel(a, ow, 0, room.h - o.h, 'wall-panel--plain');
      panel(a, ow, room.h - o.h, o.h, o.type === 'garage' ? 'wall-panel--garage' : 'wall-panel--door');
    });
  }

  // Shared 3D placement for fixtures, in room metres mapped to the viewer's pixel space.
  function geometry(box, room) {
    var pv = parseFloat(getComputedStyle(box).getPropertyValue('--pv')) || 30;
    var boxW = room.w * pv;
    var boxH = room.h * pv;

    return {
      pv: pv,
      x: function (v) { return (v - room.w / 2) * pv; },
      y: function (up) { return (room.h / 2 - up) * pv; },
      z: function (v) { return (v - room.l / 2) * pv; },
      face: function (cls, wpx, hpx, x, y, z, rot) {
        var el = document.createElement('div');
        el.className = 'cab-face ' + cls;
        el.style.width = wpx + 'px';
        el.style.height = hpx + 'px';
        el.style.left = ((boxW - wpx) / 2) + 'px';
        el.style.top = ((boxH - hpx) / 2) + 'px';
        el.style.transform = 'translate3d(' + x + 'px,' + y + 'px,' + z + 'px) ' + rot;
        box.appendChild(el);
        return el;
      }
    };
  }

  // The store cabinet: floor to ceiling, 6 bays of 2 doors, the upper level taller, labels on the front.
  function buildCabinet3d(box, room, items) {
    var c = room.cabinet;
    var g = geometry(box, room);
    var faceY = g.y(c.h / 2);
    var midZ = (c.from + c.to) / 2;
    var midX = room.w - c.depth / 2;
    var lenPx = (c.to - c.from) * g.pv;
    var depthPx = c.depth * g.pv;
    var hPx = c.h * g.pv;

    var front = g.face('cab-face--front', lenPx, hPx, g.x(room.w - c.depth), faceY, g.z(midZ), 'rotateY(-90deg)');
    g.face('cab-face--side', lenPx, hPx, g.x(room.w - 0.05), faceY, g.z(midZ), 'rotateY(90deg)');
    g.face('cab-face--side', depthPx, hPx, g.x(midX), faceY, g.z(c.from), 'rotateY(180deg)');
    g.face('cab-face--side', depthPx, hPx, g.x(midX), faceY, g.z(c.to), '');
    g.face('cab-face--top', depthPx, lenPx, g.x(midX), g.y(c.h), g.z(midZ), 'rotateX(90deg)');

    front.style.gridTemplateColumns = 'repeat(' + c.sections + ', minmax(0, 1fr))';
    front.style.gridTemplateRows = c.levels.map(function (l) { return l.h + 'fr'; }).join(' ');

    // Left to right on the front runs north to south, so A1 sits at the door end (south, right).
    var index = 0;
    c.levels.forEach(function (level) {
      for (var i = c.sections; i >= 1; i -= 1) {
        var cell = document.createElement('span');
        cell.className = 'cab-cell';
        if (index % c.sections === 0) { cell.classList.add('cab-cell--start'); }
        if (index < c.sections) { cell.classList.add('cab-cell--top'); }
        cell.setAttribute('data-cell', level.key + i);
        cell.textContent = level.key + i;
        front.appendChild(cell);
        index += 1;
      }
    });

    // Stock quantities shown on their door.
    applyCabinetStock(front, items);
  }

  // Paint (or repaint) the quantity badges and locator ids on the cabinet doors.
  function applyCabinetStock(front, items) {
    front.querySelectorAll('.cab-badge').forEach(function (badge) { badge.remove(); });
    front.querySelectorAll('[data-cell]').forEach(function (cell) {
      cell.removeAttribute('data-item-ids');
      cell.classList.remove('is-active');
    });
    var totals = {};
    var ids = {};
    (items || []).forEach(function (item) {
      if (item.zone.type !== 'cabinet') { return; }
      var key = item.zone.level + item.zone.bay;
      totals[key] = (totals[key] || 0) + item.qty;
      ids[key] = (ids[key] || '') + item.id + ',';
    });
    Object.keys(totals).forEach(function (key) {
      var cell = front.querySelector('[data-cell="' + key + '"]');
      if (!cell) { return; }
      cell.setAttribute('data-item-ids', ids[key]);
      var badge = document.createElement('span');
      badge.className = 'cab-badge';
      badge.textContent = totals[key];
      cell.appendChild(badge);
    });
  }

  // The work table beside the cabinet: a thin top, a drawer pedestal at the far-left end, one leg.
  function buildTable3d(box, room, items) {
    var t = room.table;
    var g = geometry(box, room);
    var midX = room.w - t.depth / 2;
    var midZ = (t.from + t.to) / 2;
    var lenPx = (t.to - t.from) * g.pv;
    var depthPx = t.depth * g.pv;
    var top = 0.04;

    g.face('cab-face--top', depthPx, lenPx, g.x(midX), g.y(t.h), g.z(midZ), 'rotateX(90deg)');

    var d = t.drawer;
    var dLenPx = (d.to - d.from) * g.pv;
    var dY = g.y(d.h / 2);
    var drawer = g.face('cab-face--front drawer-face', dLenPx, d.h * g.pv, g.x(room.w - t.depth), dY, g.z((d.from + d.to) / 2), 'rotateY(-90deg)');
    g.face('cab-face--side', depthPx, d.h * g.pv, g.x(midX), dY, g.z(d.to), '');

    var legH = t.h - top;
    var needsLeg = !room.cabinet || t.to < room.cabinet.from - 0.01;
    if (needsLeg) {
      g.face('cab-face--leg', top * g.pv, legH * g.pv, g.x(room.w - t.depth), g.y(legH / 2), g.z(t.to - top / 2), 'rotateY(-90deg)');
    }

    // Stock on the table, shown on the drawer front.
    applyTableStock(drawer, items);
  }

  function applyTableStock(drawer, items) {
    drawer.querySelectorAll('.cab-badge').forEach(function (badge) { badge.remove(); });
    drawer.removeAttribute('data-item-ids');
    drawer.classList.remove('is-active');
    var tableItems = (items || []).filter(function (i) { return i.zone.type === 'table'; });
    if (!tableItems.length) { return; }
    drawer.setAttribute('data-item-ids', tableItems.map(function (i) { return i.id; }).join(',') + ',');
    var badge = document.createElement('span');
    badge.className = 'cab-badge';
    badge.textContent = tableItems.reduce(function (sum, i) { return sum + i.qty; }, 0);
    drawer.appendChild(badge);
  }

  // Floor spots in the warehouse: painted markers with their register code.
  function buildFloorMarkers(box, room, items) {
    var floors = (items || []).filter(function (i) { return i.zone.type === 'floor'; });
    if (!floors.length) { return; }
    var g = geometry(box, room);
    floors.forEach(function (item) {
      var mark = g.face('floor-mark', 0.9 * g.pv, 0.5 * g.pv, g.x(item.zone.x), g.y(0.04), g.z(item.zone.z), 'rotateX(90deg)');
      mark.textContent = item.locLabel;
      mark.setAttribute('data-item-ids', item.id);
    });
  }

  // Repaint every stock locator in the 3D view after the register changes.
  function syncLocators(box, room, items) {
    box.querySelectorAll('.floor-mark').forEach(function (mark) { mark.remove(); });
    buildFloorMarkers(box, room, items);
    var front = box.querySelector('.cab-face--front');
    if (front) { applyCabinetStock(front, items); }
    var drawer = box.querySelector('.drawer-face');
    if (drawer) { applyTableStock(drawer, items); }
  }

  // Stock register table; the location button highlights that line's spot in the 3D view.
  // Remove one row from the register, its locator and the database/local patch.
  function removeItemFromRegister(item, roomItems, el) {
    if (el && el._edit && el._edit.id() === item.id) { el._edit.cancel(); }

    var index = ITEMS.indexOf(item);
    if (index !== -1) { ITEMS.splice(index, 1); }
    var roomIndex = roomItems.indexOf(item);
    if (roomIndex !== -1) { roomItems.splice(roomIndex, 1); }

    labelItems(roomItems);
    deleteStoredItem(item).then(function (where) {
      if (where === 'auth') {
        window.alert('Your admin session expired. Sign in and delete again.');
        location.reload();
      }
    });

    var stock = el ? el.querySelector('.stock') : null;
    if (stock) { buildStock(stock, roomItems); }
    var box = el ? el.querySelector('.viewer__box') : null;
    if (box) { syncLocators(box, ROOMS[el.dataset.room], roomItems); }
    if (searchApply) { searchApply(); }
  }

  function buildStock(stock, items) {
    var body = stock.querySelector('[data-stock-body]');
    var table = stock.querySelector('.stock__table');
    var empty = stock.querySelector('[data-stock-empty]');
    var roomEl = stock.closest('[data-room]');
    var box = roomEl ? roomEl.querySelector('.viewer__box') : null;
    if (!body) { return; }
    body.textContent = '';

    if (!items.length) {
      if (table) { table.hidden = true; }
      if (empty) { empty.hidden = false; }
      return;
    }
    if (empty) { empty.hidden = true; }
    if (table) { table.hidden = false; }

    items.forEach(function (item) {
      var tr = document.createElement('tr');

      function cell(text, cls) {
        var td = document.createElement('td');
        if (cls) { td.className = cls; }
        td.textContent = text;
        tr.appendChild(td);
        return td;
      }

      var nameCell = cell('');
      nameCell.appendChild(document.createTextNode(item.name));
      if (item.serial) {
        var serialLine = document.createElement('span');
        serialLine.className = 'stock__serial';
        serialLine.textContent = 'SN ' + item.serial;
        nameCell.appendChild(serialLine);
      }
      cell(String(item.qty), 'num');

      var statusCell = cell('', 'stock__statuscell');
      var statusBadge = document.createElement('span');
      statusBadge.className = 'stock__status stock__status--' + (STATUS_LABELS[item.status] ? item.status : 'in_stock');
      statusBadge.textContent = statusLabel(item.status);
      statusCell.appendChild(statusBadge);

      cell(item.authorizer);
      cell(item.project || 'None', 'stock__proj');

      var attCell = cell('', 'stock__att');
      if (item.attachment && item.attachment.path) {
        var attLink = document.createElement('a');
        attLink.className = 'textbtn stock__attlink';
        attLink.href = item.attachment.path;
        attLink.target = '_blank';
        attLink.rel = 'noopener';
        attLink.textContent = 'View';
        attLink.title = item.attachment.name || '';
        attLink.setAttribute('aria-label', 'Open attachment for ' + item.name);
        attCell.appendChild(attLink);
      } else {
        attCell.textContent = 'None';
      }

      var locCell = cell('');
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'textbtn stock__loc';
      btn.textContent = item.locLabel;
      btn.setAttribute('aria-pressed', 'false');
      btn.setAttribute('aria-label', 'Show ' + item.name + ' on the model');
      btn.addEventListener('click', function () {
        if (!box) { return; }
        if (roomEl && roomEl._setView) { roomEl._setView('3d'); }
        var wasPressed = btn.getAttribute('aria-pressed') === 'true';
        box.querySelectorAll('[data-item-ids]').forEach(function (mark) {
          mark.classList.remove('is-active');
        });
        stock.querySelectorAll('.stock__loc').forEach(function (other) {
          other.setAttribute('aria-pressed', 'false');
        });
        if (wasPressed) { return; }
        box.querySelectorAll('[data-item-ids]').forEach(function (mark) {
          if ((mark.getAttribute('data-item-ids') || '').split(',').indexOf(item.id) !== -1) {
            mark.classList.add('is-active');
          }
        });
        btn.setAttribute('aria-pressed', 'true');
      });
      locCell.appendChild(btn);

      if (admin) {
        var actionsCell = cell('', 'stock__actions');

        var stockBtn = document.createElement('button');
        stockBtn.type = 'button';
        stockBtn.className = 'textbtn';
        stockBtn.textContent = 'Stock';
        stockBtn.setAttribute('aria-label', 'Record a stock movement for ' + item.name);
        stockBtn.addEventListener('click', function () {
          if (movementDialog) { movementDialog.open(item, items, roomEl); }
        });
        actionsCell.appendChild(stockBtn);

        var editBtn = document.createElement('button');
        editBtn.type = 'button';
        editBtn.className = 'textbtn';
        editBtn.textContent = 'Edit';
        editBtn.setAttribute('aria-label', 'Edit ' + item.name);
        editBtn.addEventListener('click', function () {
          if (roomEl && roomEl._edit) { roomEl._edit.begin(item); }
        });
        actionsCell.appendChild(editBtn);

        var deleteBtn = document.createElement('button');
        deleteBtn.type = 'button';
        deleteBtn.className = 'textbtn stock__delete';
        deleteBtn.textContent = 'Delete';
        deleteBtn.setAttribute('aria-label', 'Delete ' + item.name);
        deleteBtn.addEventListener('click', function () {
          if (!window.confirm('Delete "' + item.name + '" from the register? Its movement history is removed too.')) { return; }
          removeItemFromRegister(item, items, roomEl);
        });
        actionsCell.appendChild(deleteBtn);
      }

      body.appendChild(tr);
    });
  }

  // Add-item form: also switches into edit mode for an existing row.
  function setupAddForm(el, room, roomItems) {
    var form = el.querySelector('.add__form');
    if (!form) { return null; }

    var details = form.closest('details');
    var nameInput = form.querySelector('#add-name');
    var qtyInput = form.querySelector('#add-qty');
    var serialInput = form.querySelector('#add-serial');
    var authorizerInput = form.querySelector('#add-authorizer');
    var locationSelect = form.querySelector('#add-location');
    var projectBox = form.querySelector('#add-is-project');
    var projectNoInput = form.querySelector('#add-project');
    var submitBtn = form.querySelector('.add__submit');
    var cancelBtn = form.querySelector('[data-add-cancel]');
    var help = form.querySelector('.add__help');
    var attachmentInput = form.querySelector('#add-attachment');
    var attachmentHint = form.querySelector('[data-attachment-hint]');
    var currentAttachment = form.querySelector('[data-attachment-current]');
    var removeWrap = form.querySelector('[data-attachment-remove-wrap]');
    var removeBox = form.querySelector('#add-remove-attachment');
    var box = el.querySelector('.viewer__box');

    if (serverItems) { help.textContent = 'Saved to the inventory_management database.'; }
    var defaultHelp = help.textContent;

    if (!hasServer() && attachmentInput) {
      attachmentInput.disabled = true;
      if (attachmentHint) { attachmentHint.textContent = 'Attachments need the shared server.'; }
    }

    var editingId = null;
    var editingZone = null;

    if (room.cabinet) {
      room.cabinet.levels.forEach(function (level) {
        for (var i = 1; i <= room.cabinet.sections; i += 1) {
          var option = document.createElement('option');
          option.value = level.key + i;
          option.textContent = level.key + i + ' (' + level.name + ')';
          locationSelect.appendChild(option);
        }
      });
      if (room.table) {
        var tableOption = document.createElement('option');
        tableOption.value = 'Table';
        tableOption.textContent = 'Table';
        locationSelect.appendChild(tableOption);
      }
    } else {
      var floorOption = document.createElement('option');
      floorOption.value = 'floor';
      floorOption.textContent = 'Floor spot (placed automatically)';
      locationSelect.appendChild(floorOption);
    }

    projectBox.addEventListener('change', function () {
      projectNoInput.disabled = !projectBox.checked;
      if (!projectBox.checked) { projectNoInput.value = ''; }
    });

    function stopEditing() {
      editingId = null;
      editingZone = null;
      if (submitBtn) { submitBtn.textContent = 'Add item'; }
      if (cancelBtn) { cancelBtn.hidden = true; }
      if (attachmentInput) { attachmentInput.value = ''; }
      if (currentAttachment) {
        currentAttachment.textContent = '';
        currentAttachment.hidden = true;
      }
      if (removeWrap) { removeWrap.hidden = true; }
      if (removeBox) { removeBox.checked = false; }
    }

    function cancelEdit() {
      stopEditing();
      form.reset();
      projectNoInput.disabled = true;
      help.textContent = defaultHelp;
      if (details) { details.open = false; }
    }

    function beginEdit(item) {
      editingId = item.id;
      editingZone = item.zone;

      nameInput.value = item.name;
      qtyInput.value = String(item.qty);
      if (serialInput) { serialInput.value = item.serial || ''; }
      authorizerInput.value = item.authorizer;
      projectBox.checked = Boolean(item.project);
      projectNoInput.value = item.project || '';
      projectNoInput.disabled = !item.project;

      if (item.zone.type === 'cabinet') {
        locationSelect.value = item.zone.level + item.zone.bay;
      } else if (item.zone.type === 'table') {
        locationSelect.value = 'Table';
      } else {
        locationSelect.value = 'floor';
      }

      if (attachmentInput) { attachmentInput.value = ''; }
      if (currentAttachment) {
        currentAttachment.textContent = '';
        var hasAttachment = Boolean(item.attachment && item.attachment.path);
        if (hasAttachment) {
          var prefix = document.createElement('span');
          prefix.textContent = 'Current: ';
          var link = document.createElement('a');
          link.href = item.attachment.path;
          link.target = '_blank';
          link.rel = 'noopener';
          link.textContent = item.attachment.name || 'attachment';
          currentAttachment.appendChild(prefix);
          currentAttachment.appendChild(link);
        }
        currentAttachment.hidden = !hasAttachment;
      }
      if (removeWrap) { removeWrap.hidden = !(item.attachment && item.attachment.path); }
      if (removeBox) { removeBox.checked = false; }

      if (submitBtn) { submitBtn.textContent = 'Save changes'; }
      if (cancelBtn) { cancelBtn.hidden = false; }
      if (details) { details.open = true; }
      help.textContent = 'Editing “' + item.name + '”. Save to update the register.';
      nameInput.focus();
    }

    if (cancelBtn) {
      cancelBtn.addEventListener('click', function () {
        cancelEdit();
        help.textContent = 'Edit cancelled.';
      });
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();

      var name = nameInput.value.trim();
      var qty = parseInt(qtyInput.value, 10);
      var serial = serialInput ? serialInput.value.trim() : '';
      var authorizer = authorizerInput.value.trim();
      var isProject = projectBox.checked;
      var projectNo = projectNoInput.value.trim();

      if (!name) { help.textContent = 'Write the item name.'; nameInput.focus(); return; }
      if (!(qty >= 1)) { help.textContent = 'Quantity has to be 1 or more.'; qtyInput.focus(); return; }
      if (serial && qty !== 1) {
        help.textContent = 'A serial number belongs to one unit, so quantity has to be 1.';
        qtyInput.focus();
        return;
      }
      if (!authorizer) { help.textContent = 'Write who authorised this item.'; authorizerInput.focus(); return; }
      if (isProject && !projectNo) { help.textContent = 'Project stock needs its project number.'; projectNoInput.focus(); return; }

      var chosen = locationSelect.value;
      var zone;
      if (chosen === 'Table') {
        zone = { type: 'table' };
      } else if (chosen === 'floor') {
        if (editingId !== null && editingZone && editingZone.type === 'floor') {
          zone = { type: 'floor', x: editingZone.x, z: editingZone.z };
        } else {
          var placed = ITEMS.filter(function (item) {
            return item.room === el.dataset.room && item.zone.type === 'floor';
          }).length;
          zone = {
            type: 'floor',
            x: 1.2 + (placed % 3) * 1.6,
            z: 1.1 + Math.min(2, Math.floor(placed / 3)) * 1.5
          };
        }
      } else {
        zone = { type: 'cabinet', level: chosen.charAt(0), bay: parseInt(chosen.slice(1), 10) };
      }

      var editing = null;
      if (editingId !== null) {
        roomItems.some(function (roomItem) {
          if (roomItem.id === editingId) { editing = roomItem; return true; }
          return false;
        });
      }

      var file = attachmentInput && attachmentInput.files ? attachmentInput.files[0] : null;
      if (file && file.size > MAX_ATTACHMENT_BYTES) {
        help.textContent = 'Attachment must be 4 MB or less.';
        attachmentInput.focus();
        return;
      }

      var attachment;
      if (file) {
        attachment = null; // filled in after the upload
      } else if (editing && removeBox && removeBox.checked) {
        attachment = null;
      } else {
        attachment = editing ? (editing.attachment || null) : null;
      }

      function saveItem(finalAttachment) {
        var item = editing || { id: 'u' + Date.now().toString(36), room: el.dataset.room };
        item.name = name;
        item.serial = serial || null;
        item.qty = qty;
        item.authorizer = authorizer;
        item.project = isProject ? projectNo : null;
        item.zone = zone;
        item.attachment = finalAttachment || null;

        if (!editing) {
          ITEMS.push(item);
          roomItems.push(item);
        }

        labelItems(roomItems);
        stopEditing();
        form.reset();
        projectNoInput.disabled = true;

        var stock = el.querySelector('.stock');
        if (stock) { buildStock(stock, roomItems); }
        if (box) { syncLocators(box, room, roomItems); }
        if (searchApply) { searchApply(); }

        var saved = editing ? updateStoredItem(item) : storeItem(item);
        saved.then(function (where) {
          if (where === 'auth') {
            help.textContent = 'Your admin session expired. Sign in and try again.';
            window.alert('Your admin session expired. Sign in and try again.');
            location.reload();
            return;
          }

          if (editing) {
            help.textContent = where === 'db'
              ? 'Item updated in the database.'
              : 'Item updated in this browser only.';
            if (details) { details.open = false; }
          } else {
            help.textContent = where === 'db'
              ? 'Added to the register. Saved to the database.'
              : 'Added to the register. Saved in this browser only.';
          }
        });
      }

      if (file) {
        help.textContent = 'Uploading attachment…';
        uploadAttachment(file).then(function (result) {
          if (result === 'auth') {
            help.textContent = 'Your admin session expired. Sign in and try again.';
            window.alert('Your admin session expired. Sign in and try again.');
            location.reload();
            return;
          }
          if (!result) {
            help.textContent = 'Could not upload the attachment. Use JPG, PNG, WEBP, GIF or PDF up to 4 MB.';
            return;
          }
          saveItem(result);
        });
      } else {
        saveItem(attachment);
      }
    });

    return { begin: beginEdit, cancel: cancelEdit, id: function () { return editingId; } };
  }

  // Switch between the 2D plan and the 3D model on a room page.
  function setupViewSwitch(el) {
    var switcher = el.querySelector('.view-switch');
    var viewerFig = el.querySelector('[data-viewer]');
    var planFig = el.querySelector('[data-plan-view]');
    if (!switcher || !viewerFig || !planFig) { return null; }
    var buttons = Array.prototype.slice.call(switcher.querySelectorAll('button'));

    function set(view) {
      var is3d = view === '3d';
      viewerFig.hidden = !is3d;
      planFig.hidden = is3d;
      buttons.forEach(function (b) {
        b.setAttribute('aria-pressed', String(b.dataset.view === view));
      });
    }

    buttons.forEach(function (b) {
      b.addEventListener('click', function () { set(b.dataset.view); });
    });

    return set;
  }

  // 3D room cutaway: the box rotates, the browser culls the walls facing away from the viewer.
  function setupViewer(viewer, room, items) {
    var box = viewer.querySelector('.viewer__box');
    var stage = viewer.querySelector('.viewer__stage');
    var reset = viewer.querySelector('[data-reset]');
    var zoomIn = viewer.querySelector('[data-zoom-in]');
    var zoomOut = viewer.querySelector('[data-zoom-out]');
    var ZOOM_MIN = 0.6;
    var ZOOM_MAX = 1.8;
    // Matches the stage's CSS perspective; the zoom is a dolly toward that eye point, not a model scale.
    var PERSPECTIVE = 1000;
    var homeYaw = room.view ? room.view.yaw : -35;
    var homePitch = room.view ? room.view.pitch : -24;
    var yaw = homeYaw;
    var pitch = homePitch;
    var zoom = 1;
    var dragging = false;
    var lastX = 0;
    var lastY = 0;

    box.style.setProperty('--rw', room.w);
    box.style.setProperty('--rl', room.l);
    box.style.setProperty('--rh', room.h);
    // Frame each room in the stage: long rooms draw at a smaller metre scale so the whole box stays in view.
    box.style.setProperty('--pv', Math.min(30, 320 / Math.max(room.w, room.l)) + 'px');

    buildWalls3d(box, room);
    if (room.cabinet) { buildCabinet3d(box, room, items); }
    if (room.table) { buildTable3d(box, room, items); }
    buildFloorMarkers(box, room, items);

    stage.setAttribute('aria-label', '3D view of the ' + room.name + ': floor ' + room.w + ' by ' + room.l + ' metres, ceiling height ' + room.h + ' metres. Drag, or use the arrow keys, to rotate; zoom with a pinch, the plus and minus buttons, the keyboard, or the mouse wheel.');

    function render() {
      // Apparent size at the centre plane equals the zoom factor, achieved by moving the scene along
      // the viewer axis (t = P - P/s), so nearing walls foreshorten like a camera approaching.
      var dolly = PERSPECTIVE * (1 - 1 / zoom);
      box.style.transform = 'translateZ(' + dolly + 'px) rotateX(' + pitch + 'deg) rotateY(' + yaw + 'deg)';
    }

    function syncZoom() {
      if (zoomIn) { zoomIn.disabled = zoom >= ZOOM_MAX - 0.001; }
      if (zoomOut) { zoomOut.disabled = zoom <= ZOOM_MIN + 0.001; }
    }

    function setZoom(value) {
      zoom = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, value));
      render();
      syncZoom();
    }

    // Track each pointer so a two-finger pinch dollies the camera instead of rotating the room.
    var pointers = [];
    var pinchDistance = 0;

    function distanceBetween(a, b) {
      var dx = b.x - a.x;
      var dy = b.y - a.y;
      return Math.sqrt(dx * dx + dy * dy) || 1;
    }

    stage.addEventListener('pointerdown', function (e) {
      pointers.push({ id: e.pointerId, x: e.clientX, y: e.clientY });
      if (stage.setPointerCapture) { stage.setPointerCapture(e.pointerId); }
      if (pointers.length === 1) {
        dragging = true;
        lastX = e.clientX;
        lastY = e.clientY;
      } else if (pointers.length === 2) {
        dragging = false;
        pinchDistance = distanceBetween(pointers[0], pointers[1]);
      }
    });

    stage.addEventListener('pointermove', function (e) {
      var i;
      for (i = 0; i < pointers.length; i += 1) {
        if (pointers[i].id === e.pointerId) {
          pointers[i].x = e.clientX;
          pointers[i].y = e.clientY;
          break;
        }
      }
      if (i === pointers.length) { return; }

      if (pointers.length >= 2) {
        // Spread fingers apart to zoom in, pinch together to zoom out. The zoom is incremental,
        // so it stays responsive at the min/max limits.
        var distance = distanceBetween(pointers[0], pointers[1]);
        setZoom(zoom * (distance / pinchDistance));
        pinchDistance = distance;
        return;
      }

      if (!dragging) { return; }
      yaw += (e.clientX - lastX) * 0.4;
      pitch = Math.max(-80, Math.min(-4, pitch - (e.clientY - lastY) * 0.3));
      lastX = e.clientX;
      lastY = e.clientY;
      render();
    });

    function stop(e) {
      pointers = pointers.filter(function (p) { return p.id !== e.pointerId; });
      if (pointers.length === 1) {
        // One finger lifted: resume rotating from where the other finger is, with no jump.
        dragging = true;
        lastX = pointers[0].x;
        lastY = pointers[0].y;
      } else if (pointers.length >= 2) {
        dragging = false;
        pinchDistance = distanceBetween(pointers[0], pointers[1]);
      } else {
        dragging = false;
      }
    }
    stage.addEventListener('pointerup', stop);
    stage.addEventListener('pointercancel', stop);

    stage.addEventListener('keydown', function (e) {
      var step = 12;
      if (e.key === 'ArrowLeft') { yaw -= step; }
      else if (e.key === 'ArrowRight') { yaw += step; }
      else if (e.key === 'ArrowUp') { pitch = Math.min(-4, pitch + step); }
      else if (e.key === 'ArrowDown') { pitch = Math.max(-80, pitch - step); }
      else if (e.key === '+' || e.key === '=') { setZoom(zoom * 1.15); }
      else if (e.key === '-' || e.key === '_') { setZoom(zoom / 1.15); }
      else { return; }
      e.preventDefault();
      render();
    });

    stage.addEventListener('wheel', function (e) {
      if (e.ctrlKey) { return; }
      e.preventDefault();
      setZoom(zoom * Math.exp(-e.deltaY * 0.0012));
    }, { passive: false });

    if (zoomIn) {
      zoomIn.addEventListener('click', function () { setZoom(zoom * 1.15); });
    }
    if (zoomOut) {
      zoomOut.addEventListener('click', function () { setZoom(zoom / 1.15); });
    }

    if (reset) {
      reset.addEventListener('click', function () {
        yaw = homeYaw;
        pitch = homePitch;
        setZoom(1);
      });
    }

    render();
    syncZoom();
  }

  // The MySQL database, when the PHP API is reachable, is the source of truth; otherwise
  // the built-in seed plus this browser's saved additions, edits and deletions apply.
  var fromServer = hasServer() ? await loadServerItems() : null;
  if (Array.isArray(fromServer)) {
    serverItems = fromServer;
    ITEMS = fromServer;
  } else {
    ITEMS = applyLocalState(ITEMS);
  }

  // Reads are public; adding, editing and deleting need an admin session. Opened
  // straight from disk there is no server, so the local register stays editable.
  if (hasServer()) {
    var session = await loadSession();
    if (session) {
      admin = session.authenticated === true;
      adminConfigured = session.configured !== false;
    }
  } else {
    admin = true;
  }

  document.querySelectorAll('[data-room]').forEach(function (el) {
    var room = ROOMS[el.dataset.room];
    if (!room) { return; }

    var roomItems = ITEMS.filter(function (item) { return item.room === el.dataset.room; });
    labelItems(roomItems);

    var count = el.querySelector('[data-count]');
    if (count) { count.textContent = roomItems.length + (roomItems.length === 1 ? ' item' : ' items'); }

    var size = el.querySelector('[data-size]');
    if (size) { size.textContent = formatSize(room); }

    var plan = el.querySelector('.plan');
    if (plan) {
      plan.style.setProperty('--plan-w', room.w);
      plan.style.setProperty('--plan-h', room.l);
      var top = plan.querySelector('.plan__dim--top .dim__value');
      var side = plan.querySelector('.plan__dim--side .dim__value');
      if (top) { top.textContent = room.w + NBSP + 'm'; }
      if (side) { side.textContent = room.l + NBSP + 'm'; }
      buildPlan(plan, room);
    }

    var spec = el.querySelector('[data-spec]');
    if (spec) {
      spec.querySelector('[data-spec-w]').textContent = room.w + NBSP + 'm';
      spec.querySelector('[data-spec-l]').textContent = room.l + NBSP + 'm';
      spec.querySelector('[data-spec-h]').textContent = room.h + NBSP + 'm';

      var fixtures = room.openings.map(function (o) {
        return [o.type === 'garage' ? 'Garage door' : 'Door',
          round1(o.to - o.from) + ' × ' + round1(o.h) + NBSP + 'm'];
      });
      if (room.cabinet) {
        var cab = room.cabinet;
        fixtures.push(['Cabinet', round1(cab.to - cab.from) + ' × ' + round1(cab.depth) + ' × ' + round1(cab.h) + NBSP + 'm']);
        fixtures.push(['Cabinet levels', cab.levels.map(function (l) { return l.name + ' ' + l.h + NBSP + 'm'; }).join(', ')]);
        if (cab.topGap) { fixtures.push(['Cabinet top gap', round1(cab.topGap) + NBSP + 'm']); }
        fixtures.push(['Cabinet sections', cab.levels.map(function (l) { return l.key + '1-' + l.key + cab.sections; }).join(', ')]);
        if (cab.shelves) { fixtures.push(['Cabinet shelves', cab.shelves]); }
      }
      if (room.table) {
        fixtures.push(['Table', round1(room.table.to - room.table.from) + ' × ' + round1(room.table.depth) + ' × ' + round1(room.table.h) + NBSP + 'm']);
      }
      fixtures.forEach(function (f) {
        var row = document.createElement('div');
        var dt = document.createElement('dt');
        var dd = document.createElement('dd');
        dt.textContent = f[0];
        dd.className = 'num';
        dd.textContent = f[1];
        row.appendChild(dt);
        row.appendChild(dd);
        spec.appendChild(row);
      });
    }

    var viewer = el.querySelector('[data-viewer]');
    if (viewer) { setupViewer(viewer, room, roomItems); }

    el._setView = setupViewSwitch(el);

    var stock = el.querySelector('.stock');
    if (stock) { buildStock(stock, roomItems); }

    el._edit = setupAddForm(el, room, roomItems);
  });

  // One search bar per page: spaces on the home register, items on a room page.
  var searchApply = null;

  (function setupSearch() {
    var search = document.querySelector('.search');
    if (!search) { return; }
    var input = search.querySelector('input');
    var clearBtn = search.querySelector('.search__clear');
    if (!input || !clearBtn) { return; }

    var status = document.getElementById('result-status');
    var register = document.querySelector('.register');
    var stock = document.querySelector('.stock');
    var empty = document.getElementById('empty');
    var emptyQ = document.getElementById('empty-q');
    var emptyClear = document.getElementById('empty-clear');
    var noneLine = stock ? stock.querySelector('[data-stock-none]') : null;
    var noneQ = stock ? stock.querySelector('[data-stock-q]') : null;
    var spaces = register ? Array.prototype.slice.call(register.querySelectorAll('.room')) : [];

    function apply() {
      var term = input.value.trim().toLowerCase();
      var shown = 0;

      if (register) {
        spaces.forEach(function (space) {
          var hit = term === '' || (space.dataset.name || '').indexOf(term) !== -1;
          space.hidden = !hit;
          if (hit) { shown += 1; }
        });
        if (empty) { empty.hidden = shown !== 0; }
        if (emptyQ) { emptyQ.textContent = input.value.trim(); }
      } else if (stock) {
        var rows = stock.querySelectorAll('[data-stock-body] tr');
        rows.forEach(function (row) {
          var hit = term === '' || (row.textContent || '').toLowerCase().indexOf(term) !== -1;
          row.hidden = !hit;
          if (hit) { shown += 1; }
        });
        if (noneLine) { noneLine.hidden = shown !== 0 || rows.length === 0; }
        if (noneQ) { noneQ.textContent = input.value.trim(); }
      }

      clearBtn.hidden = term === '';
      if (status) {
        var noun = register ? 'space' : 'item';
        status.textContent = term === '' ? '' : (shown === 0
          ? 'No ' + noun + ' matches the search.'
          : shown + (shown === 1 ? ' ' + noun + ' shown.' : ' ' + noun + 's shown.'));
      }
    }

    function clear() {
      input.value = '';
      apply();
      input.focus();
    }

    input.addEventListener('input', apply);
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { clear(); }
    });
    clearBtn.addEventListener('click', clear);
    if (emptyClear) { emptyClear.addEventListener('click', clear); }

    searchApply = apply;
  })();

  // Home-page dashboard: totals from the loaded register and, for signed-in
  // admins, the latest movements.
  function renderDashboard() {
    var lines = document.querySelector('[data-dash-lines]');
    if (!lines) { return; }

    var units = 0;
    var files = 0;
    var counts = { in_stock: 0, in_use: 0, to_label: 0 };
    var rooms = {
      warehouse: { lines: 0, units: 0 },
      training: { lines: 0, units: 0 }
    };

    ITEMS.forEach(function (item) {
      var status = STATUS_LABELS[item.status] ? item.status : 'in_stock';
      var qty = Number(item.qty) || 0;

      units += qty;
      counts[status] += 1;
      if (item.attachment && item.attachment.path) { files += 1; }
      if (item.room === 'warehouse' || item.room === 'training') {
        rooms[item.room].lines += 1;
        rooms[item.room].units += qty;
      }
    });

    function set(selector, value) {
      var el = document.querySelector(selector);
      if (el) { el.textContent = value; }
    }

    set('[data-dash-lines]', String(ITEMS.length));
    set('[data-dash-units]', String(units));
    set('[data-dash-attention]', String(counts.in_use + counts.to_label));
    set('[data-dash-files]', String(files));
    set('[data-dash-in-stock]', String(counts.in_stock));
    set('[data-dash-in-use]', String(counts.in_use));
    set('[data-dash-to-label]', String(counts.to_label));
    set('[data-dash-warehouse]', rooms.warehouse.lines + ' lines · ' + rooms.warehouse.units + ' units');
    set('[data-dash-training]', rooms.training.lines + ' lines · ' + rooms.training.units + ' units');

    ['in_stock', 'in_use', 'to_label'].forEach(function (status) {
      var bar = document.querySelector('[data-dash-bar-' + status.replace(/_/g, '-') + ']');
      if (!bar) { return; }
      var share = ITEMS.length ? Math.round((counts[status] / ITEMS.length) * 100) : 0;
      bar.style.width = share + '%';
    });
  }

  function loadDashboardActivity() {
    var box = document.querySelector('[data-dash-activity]');
    if (!box) { return; }

    box.textContent = '';

    function note(text) {
      var p = document.createElement('p');
      p.className = 'dash__note';
      p.textContent = text;
      box.appendChild(p);
      return p;
    }

    if (!hasServer()) {
      note('Movement history needs the shared server.');
      return;
    }

    note('Loading movements…');

    fetch('api/movements.php?limit=5', { headers: { Accept: 'application/json' } })
      .then(function (res) { return res.ok ? res.json() : null; })
      .then(function (list) {
        box.textContent = '';
        if (!Array.isArray(list)) {
          note('Could not load recent movements.');
          return;
        }
        if (!list.length) {
          note('No movements recorded yet.');
          return;
        }

        list.forEach(function (movement) {
          var row = document.createElement('div');
          row.className = 'dash-movement';

          var delta = document.createElement('span');
          delta.className = 'movement__delta ' + (movement.delta >= 0 ? 'movement__delta--in' : 'movement__delta--out');
          delta.textContent = (movement.delta > 0 ? '+' : '') + movement.delta;

          var body = document.createElement('span');
          var item = ITEMS.filter(function (entry) { return entry.id === movement.item_id; })[0];

          if (item) {
            var link = document.createElement('a');
            link.className = 'dash-movement__name';
            link.href = item.room === 'training' ? pageUrl('training-room') : pageUrl('warehouse');
            link.textContent = item.name + (item.serial ? ' · ' + item.serial : '');
            body.appendChild(link);
          } else {
            var name = document.createElement('span');
            name.className = 'dash-movement__name';
            name.textContent = movement.item_id;
            body.appendChild(name);
          }

          var meta = document.createElement('span');
          meta.className = 'dash-movement__meta';
          var when = new Date(String(movement.created_at || '').replace(' ', 'T'));
          var parts = [statusLabel(movement.status)];
          if (movement.room) {
            var where = roomLabel(movement.room);
            if (movement.location) { where += ' · ' + movement.location; }
            parts.push(where);
          }
          parts.push(movement.authorizer);
          if (!isNaN(when.getTime())) { parts.push(when.toLocaleDateString()); }
          if (movement.note) { parts.push(movement.note); }
          meta.textContent = parts.join(' · ');
          body.appendChild(meta);

          row.appendChild(delta);
          row.appendChild(body);
          box.appendChild(row);
        });
      })
      .catch(function () {
        box.textContent = '';
        note('Could not load movements.');
      });
  }

  // Full movement ledger page: twenty rows per page with Prev/Next paging.
  function setupLedgerPage() {
    var body = document.querySelector('[data-ledger-body]');
    if (!body) { return; }

    var note = document.querySelector('[data-ledger-note]');
    var scroll = document.querySelector('[data-ledger-scroll]');
    var totalEl = document.querySelector('[data-ledger-total]');
    var pager = document.querySelector('[data-ledger-pager]');
    var pageEl = document.querySelector('[data-ledger-page]');
    var prev = document.querySelector('[data-ledger-prev]');
    var next = document.querySelector('[data-ledger-next]');
    var currentPage = 1;
    var totalPages = 1;

    function showNote(text) {
      note.textContent = text;
      note.hidden = false;
      if (scroll) { scroll.hidden = true; }
      if (pager) { pager.hidden = true; }
    }

    function renderRows(list) {
      body.textContent = '';

      list.forEach(function (movement) {
        var tr = document.createElement('tr');

        var whenCell = document.createElement('td');
        whenCell.className = 'ledger__when';
        var when = new Date(String(movement.created_at || '').replace(' ', 'T'));
        whenCell.textContent = isNaN(when.getTime()) ? '' : when.toLocaleString();
        tr.appendChild(whenCell);

        var itemCell = document.createElement('td');
        var item = ITEMS.filter(function (entry) { return entry.id === movement.item_id; })[0];
        if (item) {
          var link = document.createElement('a');
          link.href = item.room === 'training' ? pageUrl('training-room') : pageUrl('warehouse');
          link.textContent = item.name;
          itemCell.appendChild(link);
          if (item.serial) {
            var serialNote = document.createElement('span');
            serialNote.className = 'ledger__serial';
            serialNote.textContent = ' · ' + item.serial;
            itemCell.appendChild(serialNote);
          }
        } else {
          itemCell.textContent = movement.item_id;
        }
        tr.appendChild(itemCell);

        var deltaCell = document.createElement('td');
        deltaCell.className = 'num ledger__delta ' + (movement.delta >= 0 ? 'ledger__delta--in' : 'ledger__delta--out');
        deltaCell.textContent = (movement.delta > 0 ? '+' : '') + movement.delta;
        tr.appendChild(deltaCell);

        var whereCell = document.createElement('td');
        if (movement.room) {
          whereCell.textContent = roomLabel(movement.room) + (movement.location ? ' · ' + movement.location : '');
        } else {
          whereCell.textContent = '—';
        }
        tr.appendChild(whereCell);

        var statusCell = document.createElement('td');
        var badge = document.createElement('span');
        badge.className = 'stock__status stock__status--' + (STATUS_LABELS[movement.status] ? movement.status : 'in_stock');
        badge.textContent = statusLabel(movement.status);
        statusCell.appendChild(badge);
        tr.appendChild(statusCell);

        var whoCell = document.createElement('td');
        whoCell.textContent = movement.authorizer;
        tr.appendChild(whoCell);

        var noteCell = document.createElement('td');
        noteCell.className = 'ledger__note-cell';
        noteCell.textContent = movement.note || '—';
        tr.appendChild(noteCell);

        body.appendChild(tr);
      });
    }

    function loadPage(page) {
      if (!hasServer()) {
        showNote('Movement history needs the shared server.');
        return;
      }

      if (!admin) {
        note.textContent = '';
        note.appendChild(document.createTextNode('The full ledger needs an admin sign-in. The latest movements are on the '));
        var home = document.createElement('a');
        home.href = pageUrl('index');
        home.textContent = 'home page';
        note.appendChild(home);
        note.appendChild(document.createTextNode('. '));
        var signIn = document.createElement('button');
        signIn.type = 'button';
        signIn.className = 'textbtn';
        signIn.textContent = 'Sign in';
        signIn.addEventListener('click', function () {
          var toggle = document.getElementById('admin-toggle');
          if (toggle) { toggle.click(); }
        });
        note.appendChild(signIn);
        note.hidden = false;
        if (scroll) { scroll.hidden = true; }
        if (pager) { pager.hidden = true; }
        return;
      }

      showNote('Loading movements…');

      fetch('api/movements.php?page=' + page + '&per_page=20', { headers: { Accept: 'application/json' } })
        .then(function (res) {
          if (res.status === 401) { return 'auth'; }
          return res.ok ? res.json() : null;
        })
        .then(function (data) {
          if (data === 'auth') {
            showNote('Sign in as Admin to view the movement ledger.');
            return;
          }
          if (!data || !Array.isArray(data.movements)) {
            showNote('Could not load movements.');
            return;
          }

          currentPage = data.page;
          totalPages = data.pages;

          if (totalEl) {
            totalEl.textContent = data.total + (data.total === 1 ? ' movement' : ' movements');
          }

          if (!data.movements.length) {
            showNote('No movements recorded yet.');
            return;
          }

          renderRows(data.movements);
          note.hidden = true;
          scroll.hidden = false;
          pager.hidden = false;
          pageEl.textContent = 'Page ' + data.page + ' of ' + data.pages;
          prev.disabled = data.page <= 1;
          next.disabled = data.page >= data.pages;

          var url = new URL(location.href);
          url.searchParams.set('page', String(data.page));
          history.replaceState(null, '', url.toString());
        })
        .catch(function () { showNote('Could not load movements.'); });
    }

    prev.addEventListener('click', function () {
      if (currentPage > 1) { loadPage(currentPage - 1); }
    });

    next.addEventListener('click', function () {
      if (currentPage < totalPages) { loadPage(currentPage + 1); }
    });

    var initial = parseInt(new URLSearchParams(location.search).get('page'), 10);
    loadPage(initial >= 1 ? initial : 1);
  }

  // Stock movements: change quantity, set status and review recent history.
  function setupMovementDialog() {
    if (!admin || !serverItems || !document.querySelector('[data-room]')) { return null; }

    var dialog = document.createElement('dialog');
    dialog.className = 'admin-dialog move-dialog';
    dialog.innerHTML = [
      '<form class="admin-dialog__form" novalidate>',
      '  <h2>Stock movement</h2>',
      '  <p class="move-dialog__current" data-move-current></p>',
      '  <div class="field"><label for="move-direction">Movement</label>',
      '    <select id="move-direction" data-move-direction>',
      '      <option value="out">Stock out (−)</option>',
      '      <option value="in">Stock in (+)</option>',
      '      <option value="transfer">Move to other room</option>',
      '      <option value="status">Status change only</option>',
      '    </select>',
      '  </div>',
      '  <div class="field"><label for="move-qty">Quantity</label>',
      '    <input id="move-qty" type="number" inputmode="numeric" min="1" step="1" value="1" data-move-qty>',
      '  </div>',
      '  <div class="field" data-move-room-wrap hidden><label for="move-room">Room</label>',
      '    <select id="move-room" data-move-room></select>',
      '  </div>',
      '  <div class="field" data-move-destination-wrap hidden><label for="move-destination">Move to</label>',
      '    <select id="move-destination" data-move-destination></select>',
      '  </div>',
      '  <div class="field" data-move-status-wrap><label for="move-status">Status after</label>',
      '    <select id="move-status" data-move-status>',
      '      <option value="in_stock">In stock</option>',
      '      <option value="in_use">In use</option>',
      '      <option value="to_label">To label</option>',
      '    </select>',
      '  </div>',
      '  <div class="field"><label for="move-authorizer">Authorizer</label>',
      '    <input id="move-authorizer" type="text" autocomplete="name" data-move-authorizer>',
      '  </div>',
      '  <div class="field field--wide"><label for="move-note">Note</label>',
      '    <input id="move-note" type="text" maxlength="255" autocomplete="off" data-move-note>',
      '  </div>',
      '  <p class="move-dialog__hint">Use “To label” when a used item stays on the register for a physical tag. “Move to other room” moves stock there; a serialized row moves as one unit. Delete removes the item instead.</p>',
      '  <p class="admin-dialog__help" role="status" data-move-help></p>',
      '  <div class="admin-dialog__actions">',
      '    <button class="add__submit" type="submit">Save movement</button>',
      '    <button class="textbtn" type="button" data-move-cancel>Cancel</button>',
      '    <button class="textbtn move-dialog__delete" type="button" data-move-delete>Delete item</button>',
      '  </div>',
      '  <div class="move-dialog__history" data-move-history></div>',
      '</form>'
    ].join('');
    document.body.appendChild(dialog);

    var form = dialog.querySelector('form');
    var current = dialog.querySelector('[data-move-current]');
    var direction = dialog.querySelector('[data-move-direction]');
    var qtyInput = dialog.querySelector('[data-move-qty]');
    var statusWrap = dialog.querySelector('[data-move-status-wrap]');
    var statusSelect = dialog.querySelector('[data-move-status]');
    var roomWrap = dialog.querySelector('[data-move-room-wrap]');
    var roomSelect = dialog.querySelector('[data-move-room]');
    var destWrap = dialog.querySelector('[data-move-destination-wrap]');
    var destSelect = dialog.querySelector('[data-move-destination]');
    var authorizerInput = dialog.querySelector('[data-move-authorizer]');
    var noteInput = dialog.querySelector('[data-move-note]');
    var help = dialog.querySelector('[data-move-help]');
    var history = dialog.querySelector('[data-move-history]');
    var cancel = dialog.querySelector('[data-move-cancel]');
    var deleteBtn = dialog.querySelector('[data-move-delete]');
    var submit = form.querySelector('.add__submit');
    var context = null;

    function close() {
      if (typeof dialog.close === 'function') { dialog.close(); }
      else { dialog.removeAttribute('open'); }
      context = null;
    }

    function currentText(item) {
      return item.name + (item.serial ? ' · SN ' + item.serial : '') + ' · ' + item.qty + ' on register · ' + statusLabel(item.status);
    }

    function renderHistory(list) {
      history.textContent = '';
      var title = document.createElement('h3');
      title.textContent = 'Recent movements';
      history.appendChild(title);

      if (!list.length) {
        var none = document.createElement('p');
        none.className = 'move-dialog__hint';
        none.textContent = 'No movements recorded yet.';
        history.appendChild(none);
        return;
      }

      list.forEach(function (movement) {
        var row = document.createElement('div');
        row.className = 'movement';

        var delta = document.createElement('span');
        delta.className = 'movement__delta ' + (movement.delta >= 0 ? 'movement__delta--in' : 'movement__delta--out');
        delta.textContent = (movement.delta > 0 ? '+' : '') + movement.delta;

        var meta = document.createElement('span');
        var when = new Date(String(movement.created_at || '').replace(' ', 'T'));
        var parts = [statusLabel(movement.status)];
        if (movement.room) {
          var where = roomLabel(movement.room);
          if (movement.location) { where += ' · ' + movement.location; }
          parts.push(where);
        }
        if (!isNaN(when.getTime())) { parts.push(when.toLocaleString()); }
        if (movement.note) { parts.push(movement.note); }
        meta.textContent = parts.join(' · ');

        var who = document.createElement('span');
        who.textContent = movement.authorizer;

        row.appendChild(delta);
        row.appendChild(meta);
        row.appendChild(who);
        history.appendChild(row);
      });
    }

    function loadHistory(itemId) {
      history.textContent = '';
      var loading = document.createElement('p');
      loading.className = 'move-dialog__hint';
      loading.textContent = 'Loading movements…';
      history.appendChild(loading);

      fetch('api/movements.php?item_id=' + encodeURIComponent(itemId) + '&limit=10', { headers: { Accept: 'application/json' } })
        .then(function (res) { return res.ok ? res.json() : []; })
        .then(function (list) { renderHistory(Array.isArray(list) ? list : []); })
        .catch(function () { renderHistory([]); });
    }

    function open(item, roomItems, el) {
      context = { item: item, roomItems: roomItems, el: el };
      current.textContent = currentText(item);
      direction.value = 'out';
      qtyInput.value = '1';
      qtyInput.disabled = false;
      statusWrap.hidden = false;
      roomWrap.hidden = true;
      destWrap.hidden = true;
      if (submit) { submit.textContent = 'Save movement'; }
      statusSelect.value = STATUS_LABELS[item.status] ? item.status : 'in_stock';
      authorizerInput.value = item.authorizer || '';
      noteInput.value = '';
      help.textContent = '';
      loadHistory(item.id);

      if (typeof dialog.showModal === 'function') { dialog.showModal(); }
      else { dialog.setAttribute('open', ''); }
      qtyInput.focus();
    }

    function populateDestinations(roomKey) {
      var room = roomKey || roomSelect.value || (context && context.item.room === 'training' ? 'warehouse' : 'training');
      destSelect.textContent = '';

      if (room === 'warehouse') {
        var floor = document.createElement('option');
        floor.value = 'floor';
        floor.textContent = 'Floor spot (placed automatically)';
        destSelect.appendChild(floor);
        return;
      }

      var cab = ROOMS.training.cabinet;
      cab.levels.forEach(function (level) {
        for (var i = 1; i <= cab.sections; i += 1) {
          var option = document.createElement('option');
          option.value = level.key + i;
          option.textContent = level.key + i + ' (' + level.name + ')';
          destSelect.appendChild(option);
        }
      });

      var table = document.createElement('option');
      table.value = 'Table';
      table.textContent = 'Table';
      destSelect.appendChild(table);
    }

    function populateRooms() {
      if (!context) { return; }

      roomSelect.textContent = '';
      ['warehouse', 'training'].forEach(function (room) {
        if (room === context.item.room) { return; }
        var option = document.createElement('option');
        option.value = room;
        option.textContent = roomLabel(room);
        roomSelect.appendChild(option);
      });

      populateDestinations(roomSelect.value);
    }

    function syncDirection() {
      var isTransfer = direction.value === 'transfer';
      var statusOnly = direction.value === 'status';
      var oneUnit = isTransfer && context && context.item.serial;

      qtyInput.disabled = statusOnly || Boolean(oneUnit);
      statusWrap.hidden = isTransfer;
      roomWrap.hidden = !isTransfer;
      destWrap.hidden = !isTransfer;
      if (submit) { submit.textContent = isTransfer ? 'Move stock' : 'Save movement'; }
      if (isTransfer) { populateRooms(); }
      if (statusOnly || oneUnit) { qtyInput.value = '1'; }
    }

    direction.addEventListener('change', syncDirection);

    roomSelect.addEventListener('change', function () {
      populateDestinations(roomSelect.value);
    });

    cancel.addEventListener('click', close);

    deleteBtn.addEventListener('click', function () {
      if (!context) { return; }
      if (!window.confirm('Delete "' + context.item.name + '" from the register? Its movement history is removed too.')) { return; }

      var target = context;
      close();
      removeItemFromRegister(target.item, target.roomItems, target.el);
    });

    function postJson(url, payload) {
      return fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      }).then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (body) {
          return { ok: res.ok, status: res.status, body: body };
        });
      });
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!context) { return; }

      var qty = parseInt(qtyInput.value, 10);
      var isTransfer = direction.value === 'transfer';

      if (direction.value !== 'status' && !(qty >= 1)) {
        help.textContent = 'Quantity has to be 1 or more.';
        qtyInput.focus();
        return;
      }

      if (isTransfer && qty > context.item.qty) {
        help.textContent = 'Only ' + context.item.qty + ' in stock.';
        qtyInput.focus();
        return;
      }

      if (!isTransfer && direction.value === 'status' && statusSelect.value === (context.item.status || 'in_stock')) {
        help.textContent = 'Choose a different status.';
        statusSelect.focus();
        return;
      }

      var otherRoom = null;
      var request;

      if (isTransfer) {
        otherRoom = roomSelect.value;
        var chosen = destSelect.value;
        var toZone = chosen === 'Table'
          ? { type: 'table' }
          : (chosen === 'floor'
            ? { type: 'floor' }
            : { type: 'cabinet', level: chosen.charAt(0), bay: parseInt(chosen.slice(1), 10) });

        request = postJson('api/transfer.php', {
          item_id: context.item.id,
          qty: qty,
          to_room: otherRoom,
          to_zone: toZone,
          authorizer: authorizerInput.value.trim(),
          note: noteInput.value.trim()
        });
      } else {
        var delta = 0;
        if (direction.value === 'in') { delta = qty; }
        else if (direction.value === 'out') { delta = -qty; }

        request = postJson('api/movements.php', {
          item_id: context.item.id,
          delta: delta,
          status: statusSelect.value,
          authorizer: authorizerInput.value.trim(),
          note: noteInput.value.trim()
        });
      }

      if (submit) { submit.disabled = true; }
      help.textContent = 'Saving…';

      request.then(function (result) {
        if (submit) { submit.disabled = false; }

        if (result.status === 401) {
          window.alert('Your admin session expired. Sign in and try again.');
          location.reload();
          return;
        }
        if (!result.ok) {
          help.textContent = (result.body && result.body.error) || 'Could not save the movement.';
          return;
        }

        if (isTransfer) {
          if (result.body.moved) {
            var movedItem = result.body.item;
            context.item.room = movedItem.room;
            context.item.zone = movedItem.zone;
            var roomIndex = context.roomItems.indexOf(context.item);
            if (roomIndex !== -1) { context.roomItems.splice(roomIndex, 1); }
            labelItems(context.roomItems);

            var stockAfterMove = context.el.querySelector('.stock');
            if (stockAfterMove) { buildStock(stockAfterMove, context.roomItems); }
            var roomBox = context.el.querySelector('.viewer__box');
            if (roomBox) { syncLocators(roomBox, ROOMS[context.el.dataset.room], context.roomItems); }
            renderDashboard();
            if (searchApply) { searchApply(); }

            close();
            return;
          }

          context.item.qty = result.body.source.qty;
          ITEMS.push(result.body.destination);

          var stockAfterTransfer = context.el.querySelector('.stock');
          if (stockAfterTransfer) { buildStock(stockAfterTransfer, context.roomItems); }
          renderDashboard();
          if (searchApply) { searchApply(); }

          current.textContent = currentText(context.item);
          help.textContent = 'Moved ' + qty + ' to ' + roomLabel(otherRoom) + ' · ' + itemLocationLabel(result.body.destination) + '.';
          qtyInput.value = '1';
          noteInput.value = '';
          direction.value = 'out';
          syncDirection();
          loadHistory(context.item.id);
          return;
        }

        context.item.qty = result.body.item.qty;
        context.item.status = result.body.item.status;

        var stock = context.el.querySelector('.stock');
        if (stock) { buildStock(stock, context.roomItems); }
        renderDashboard();
        if (searchApply) { searchApply(); }

        close();
      }).catch(function () {
        if (submit) { submit.disabled = false; }
        help.textContent = 'Could not reach the server.';
      });
    });

    return { open: open };
  }

  // Admin button and passcode dialog: reveals or hides every write control.
  function setupAdmin() {
    var toggle = document.getElementById('admin-toggle');
    if (!toggle) { return; }

    document.querySelectorAll('.add').forEach(function (section) { section.hidden = !admin; });
    document.querySelectorAll('th[data-actions]').forEach(function (th) { th.hidden = !admin; });

    toggle.textContent = admin ? 'Sign out' : 'Admin';
    toggle.setAttribute('aria-label', admin ? 'Sign out of admin' : 'Admin sign in');

    var dialog = document.getElementById('admin-dialog');
    var form = document.getElementById('admin-form');
    var password = document.getElementById('admin-password');
    var help = document.getElementById('admin-help');
    if (!dialog || !form || !password) { return; }

    var cancel = dialog.querySelector('[data-admin-cancel]');
    var submit = form.querySelector('.add__submit');

    if (!adminConfigured) {
      if (submit) { submit.disabled = true; }
      if (help) { help.textContent = 'No admin passcode is configured on the server yet.'; }
    }

    toggle.addEventListener('click', function () {
      if (admin) {
        fetch('api/session.php', { method: 'DELETE' })
          .then(function () { location.reload(); })
          .catch(function () { location.reload(); });
        return;
      }

      if (typeof dialog.showModal === 'function') { dialog.showModal(); }
      else { dialog.setAttribute('open', ''); }
      password.focus();
    });

    if (cancel) {
      cancel.addEventListener('click', function () {
        if (typeof dialog.close === 'function') { dialog.close(); }
        else { dialog.removeAttribute('open'); }
      });
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var pass = password.value;
      if (!pass) {
        if (help) { help.textContent = 'Enter the passcode.'; }
        return;
      }

      if (submit) { submit.disabled = true; }
      if (help) { help.textContent = 'Checking…'; }

      fetch('api/session.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: pass })
      }).then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (body) {
          return { ok: res.ok, body: body };
        });
      }).then(function (result) {
        if (result.ok) { location.reload(); return; }
        if (submit) { submit.disabled = false; }
        password.select();
        if (help) { help.textContent = (result.body && result.body.error) || 'Sign-in failed.'; }
      }).catch(function () {
        if (submit) { submit.disabled = false; }
        if (help) { help.textContent = 'Could not reach the server.'; }
      });
    });
  }

  renderDashboard();
  loadDashboardActivity();
  setupLedgerPage();
  movementDialog = setupMovementDialog();
  setupAdmin();
})();
