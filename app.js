(function () {
  'use strict';

  // One place for the room data, in metres: floor width, floor length, ceiling height.
  // The markup carries matching fallback text for when scripts are off.
  var ROOMS = {
    warehouse: { name: 'warehouse', w: 6, l: 6, h: 4.2 },
    training: { name: 'training room', w: 2, l: 8, h: 3.5 }
  };

  var NBSP = '\u00A0';

  function formatSize(room) {
    return room.w + ' × ' + room.l + ' × ' + room.h + NBSP + 'm';
  }

  // 3D room cutaway: the box rotates, the browser culls the walls facing away from the viewer.
  function setupViewer(viewer, room) {
    var box = viewer.querySelector('.viewer__box');
    var stage = viewer.querySelector('.viewer__stage');
    var reset = viewer.querySelector('[data-reset]');
    var yaw = -35;
    var pitch = -24;
    var dragging = false;
    var lastX = 0;
    var lastY = 0;

    box.style.setProperty('--rw', room.w);
    box.style.setProperty('--rl', room.l);
    box.style.setProperty('--rh', room.h);

    stage.setAttribute('aria-label', '3D view of the ' + room.name + ': floor ' + room.w + ' by ' + room.l + ' metres, ceiling height ' + room.h + ' metres. Drag, or use the arrow keys, to rotate.');

    function render() {
      box.style.transform = 'rotateX(' + pitch + 'deg) rotateY(' + yaw + 'deg)';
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
      else { return; }
      e.preventDefault();
      render();
    });

    if (reset) {
      reset.addEventListener('click', function () {
        yaw = -35;
        pitch = -24;
        render();
      });
    }

    render();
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
    }

    var spec = el.querySelector('[data-spec]');
    if (spec) {
      spec.querySelector('[data-spec-w]').textContent = room.w + NBSP + 'm';
      spec.querySelector('[data-spec-l]').textContent = room.l + NBSP + 'm';
      spec.querySelector('[data-spec-h]').textContent = room.h + NBSP + 'm';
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
