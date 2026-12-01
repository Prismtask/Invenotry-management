(function () {
  'use strict';

  // One place for the room data, in metres: floor width, floor length, ceiling height.
  // The markup carries matching fallback text for when scripts are off.
  var ROOMS = {
    warehouse: { w: 6, l: 6, h: 4.2 },
    training: { w: 2, l: 8, h: 3.5 }
  };

  var NBSP = '\u00A0';

  function formatSize(room) {
    return room.w + ' × ' + room.l + ' × ' + room.h + NBSP + 'm';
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
