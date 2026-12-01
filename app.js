(function () {
  'use strict';

  // One place for the room data, in metres: floor width, floor length, ceiling height.
  // Openings: north/south walls measure from the west corner, east/west walls from the north corner.
  // The markup carries matching fallback text for when scripts are off.
  var ROOMS = {
    warehouse: {
      name: 'warehouse', w: 6, l: 6, h: 4.2,
      view: { yaw: -35, pitch: -24 },
      openings: [
        { side: 'north', from: 0.5, to: 5.5, h: 3.8, type: 'garage' },
        { side: 'south', from: 4.8, to: 5.7, h: 2.1, type: 'door' }
      ],
      cabinet: null
    },
    training: {
      name: 'training room', w: 2.7, l: 8, h: 3.5,
      view: { yaw: 35, pitch: -24 },
      openings: [
        { side: 'west', from: 6.8, to: 7.7, h: 2.1, type: 'door' }
      ],
      cabinet: { side: 'east', depth: 0.5, from: 2.1, to: 7.7, h: 3.5, sections: 6, levels: [{ key: 'A', name: 'upper', h: 2.2 }, { key: 'B', name: 'lower', h: 1.3 }], shelves: 'upper 3 (top largest), lower 2' },
      table: { side: 'east', depth: 0.6, from: 0.15, to: 2.0, h: 0.78, drawer: { from: 0.15, to: 1.0, h: 0.65 } }
    }
  };

  var NBSP = '\u00A0';
  var SVG_NS = 'http://www.w3.org/2000/svg';

  function round1(n) {
    return Math.round(n * 10) / 10;
  }

  function formatSize(room) {
    return room.w + ' × ' + room.l + ' × ' + room.h + NBSP + 'm';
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
  function buildCabinet3d(box, room) {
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
        cell.textContent = level.key + i;
        front.appendChild(cell);
        index += 1;
      }
    });
  }

  // The work table beside the cabinet: a thin top, a drawer pedestal at the far-left end, one leg.
  function buildTable3d(box, room) {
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
    g.face('cab-face--front drawer-face', dLenPx, d.h * g.pv, g.x(room.w - t.depth), dY, g.z((d.from + d.to) / 2), 'rotateY(-90deg)');
    g.face('cab-face--side', depthPx, d.h * g.pv, g.x(midX), dY, g.z(d.to), '');

    var legH = t.h - top;
    g.face('cab-face--leg', top * g.pv, legH * g.pv, g.x(room.w - t.depth), g.y(legH / 2), g.z(t.to - top / 2), 'rotateY(-90deg)');
  }

  // 3D room cutaway: the box rotates, the browser culls the walls facing away from the viewer.
  function setupViewer(viewer, room) {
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

    buildWalls3d(box, room);
    if (room.cabinet) { buildCabinet3d(box, room); }
    if (room.table) { buildTable3d(box, room); }

    stage.setAttribute('aria-label', '3D view of the ' + room.name + ': floor ' + room.w + ' by ' + room.l + ' metres, ceiling height ' + room.h + ' metres. Drag, or use the arrow keys, to rotate; zoom with the plus and minus buttons, the keyboard, or the mouse wheel.');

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

    stage.addEventListener('pointerdown', function (e) {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      if (stage.setPointerCapture) { stage.setPointerCapture(e.pointerId); }
    });

    stage.addEventListener('pointermove', function (e) {
      if (!dragging) { return; }
      yaw += (e.clientX - lastX) * 0.4;
      pitch = Math.max(-80, Math.min(-4, pitch - (e.clientY - lastY) * 0.3));
      lastX = e.clientX;
      lastY = e.clientY;
      render();
    });

    function stop() { dragging = false; }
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

  document.querySelectorAll('[data-room]').forEach(function (el) {
    var room = ROOMS[el.dataset.room];
    if (!room) { return; }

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
    if (viewer) { setupViewer(viewer, room); }
  });

  // Search filters the spaces on the register page.
  var input = document.getElementById('search-q');
  if (!input) { return; }

  var rooms = Array.prototype.slice.call(document.querySelectorAll('.room'));
  var empty = document.getElementById('empty');
  var emptyQ = document.getElementById('empty-q');
  var clearBtn = document.getElementById('search-clear');
  var emptyClear = document.getElementById('empty-clear');
  var status = document.getElementById('result-status');

  function apply() {
    var term = input.value.trim().toLowerCase();
    var shown = 0;

    rooms.forEach(function (room) {
      var hit = term === '' || room.dataset.name.indexOf(term) !== -1;
      room.hidden = !hit;
      if (hit) { shown += 1; }
    });

    empty.hidden = shown !== 0;
    emptyQ.textContent = input.value.trim();
    clearBtn.hidden = term === '';
    status.textContent = term === '' ? '' : (shown === 0
      ? 'No space matches the search.'
      : shown + (shown === 1 ? ' space shown.' : ' spaces shown.'));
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
  emptyClear.addEventListener('click', clear);
})();
