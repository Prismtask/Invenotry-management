(function () {
  'use strict';

  var input = document.getElementById('search-q');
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
