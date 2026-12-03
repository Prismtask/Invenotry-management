<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Training room, DKIM House Inventory</title>
  <meta name="description" content="Training room stock register at DKIM House Inventory, floor 2.04 by 9.6 metres, ceiling 3.5 metres.">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@600&family=IBM+Plex+Mono:wght@500&family=IBM+Plex+Sans:wght@400;500&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="styles.css?v=<?= (int) filemtime(__DIR__ . '/styles.css') ?>">
  <script src="app.js?v=<?= (int) filemtime(__DIR__ . '/app.js') ?>" defer></script>
</head>
<body>
  <header class="topbar">
    <div class="container topbar__inner">
      <a class="brand" href="index.php" aria-label="DKIM House Inventory home">
        <img src="dki_logo.png" width="46" height="40" alt="">
      </a>
      <div class="topbar__side">
        <div class="search" role="search">
          <label class="visually-hidden" for="search-q">Search inventory</label>
          <svg class="search__icon" aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5">
            <circle cx="7" cy="7" r="4.25"/>
            <path d="m10.2 10.2 3.3 3.3"/>
          </svg>
          <input id="search-q" type="search" name="q" autocomplete="off" spellcheck="false" placeholder="Item or project">
          <button class="search__clear" id="search-clear" type="button" aria-label="Clear search" hidden>
            <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5">
              <path d="M2 2l8 8M10 2l-8 8"/>
            </svg>
          </button>
        </div>
        <button class="adminbtn" id="admin-toggle" type="button">Admin</button>
      </div>
    </div>
  </header>

  <main class="container room-page" id="main" data-room="training">
    <div class="page-head">
      <h1>Training room</h1>
      <span class="dims num" data-size>2.04 × 9.6 × 3.5&nbsp;m</span>
    </div>
    <div class="room-lay">
      <div class="room-model">
        <div class="view-switch" role="group" aria-label="Model view">
          <button class="view-switch__btn" type="button" data-view="plan" aria-pressed="false">2D plan</button>
          <button class="view-switch__btn" type="button" data-view="3d" aria-pressed="true">3D model</button>
        </div>
        <figure class="viewer" data-viewer>
        <div class="viewer__stage" tabindex="0" aria-roledescription="3D room view" aria-label="3D room view. Rotate with the arrow keys, or drag.">
          <div class="viewer__box" aria-hidden="true">
            <span class="face face--floor"></span>
            <span class="face face--back"></span>
            <span class="face face--front"></span>
            <span class="face face--left"></span>
            <span class="face face--right"></span>
          </div>
        </div>
        <figcaption class="viewer__help">
          <span>Drag to rotate. Pinch, scroll or the + and − buttons to zoom.</span>
          <div class="viewer__controls" role="group" aria-label="Zoom">
            <button class="zbtn" type="button" data-zoom-out aria-label="Zoom out">−</button>
            <button class="zbtn" type="button" data-zoom-in aria-label="Zoom in">+</button>
          </div>
          <button class="textbtn" type="button" data-reset>Reset view</button>
        </figcaption>
      </figure>
      <figure class="plan-figure" data-plan-view hidden>
        <div class="plan plan--training">
          <span class="plan__dim plan__dim--top"><span class="dim__value num">2.04&nbsp;m</span></span>
          <span class="plan__dim plan__dim--side"><span class="dim__value num">9.6&nbsp;m</span></span>
          <span class="plan__room"></span>
        </div>
      </figure>
      </div>
      <dl class="spec" data-spec>
        <div><dt>Floor width</dt><dd class="num" data-spec-w>2.04&nbsp;m</dd></div>
        <div><dt>Floor length</dt><dd class="num" data-spec-l>9.6&nbsp;m</dd></div>
        <div><dt>Ceiling height</dt><dd class="num" data-spec-h>3.5&nbsp;m</dd></div>
      </dl>
    </div>
    <section class="stock">
      <h2>Stock register</h2>
      <details class="add">
        <summary>Add item</summary>
        <form class="add__form" novalidate>
          <div class="add__grid">
            <div class="field">
              <label for="add-name">Item name</label>
              <input id="add-name" type="text" autocomplete="off" required>
            </div>
            <div class="field">
              <label for="add-qty">Quantity</label>
              <input id="add-qty" type="number" inputmode="numeric" min="1" step="1" required>
            </div>
            <div class="field">
              <label for="add-authorizer">Authorizer</label>
              <input id="add-authorizer" type="text" autocomplete="name" required>
            </div>
            <div class="field">
              <label for="add-location">Location</label>
              <select id="add-location" required></select>
            </div>
            <div class="field">
              <label for="add-is-project">Project stock</label>
              <input id="add-is-project" class="field__box" type="checkbox">
            </div>
            <div class="field">
              <label for="add-project">Project number</label>
              <input id="add-project" type="text" placeholder="PRJ-000" disabled>
            </div>
            <div class="field field--wide">
              <label for="add-attachment">Attachment (optional)</label>
              <input id="add-attachment" type="file" accept="image/jpeg,image/png,image/webp,image/gif,application/pdf">
              <p class="field__hint" data-attachment-hint>JPG, PNG, WEBP, GIF or PDF, up to 4 MB.</p>
              <p class="field__current" data-attachment-current hidden></p>
              <label class="field__remove" data-attachment-remove-wrap hidden>
                <input id="add-remove-attachment" type="checkbox"> Remove current attachment
              </label>
            </div>
          </div>
          <div class="add__foot">
            <button class="add__submit" type="submit">Add item</button>
            <button class="textbtn" type="button" data-add-cancel hidden>Cancel edit</button>
            <p class="add__help" role="status">Saved to the shared stock register.</p>
          </div>
        </form>
      </details>
      <table class="stock__table">
        <thead>
          <tr>
            <th scope="col">Item</th>
            <th scope="col" class="num">Qty</th>
            <th scope="col">Status</th>
            <th scope="col">Authorizer</th>
            <th scope="col">Project</th>
            <th scope="col">Attachment</th>
            <th scope="col">Location</th>
            <th scope="col" data-actions>Actions</th>
          </tr>
        </thead>
        <tbody data-stock-body></tbody>
      </table>
      <p class="stock__none" data-stock-none hidden>No item matches “<span data-stock-q></span>”.</p>
      <div class="empty-panel" data-stock-empty hidden>
        <p><strong>No stock recorded yet.</strong> Items added to this space will appear here.</p>
        <a class="textbtn" href="index.php">Back to all spaces</a>
      </div>
    </section>

    <p class="visually-hidden" id="result-status" role="status" aria-live="polite"></p>
  </main>

  <dialog class="admin-dialog" id="admin-dialog" aria-labelledby="admin-title">
    <form class="admin-dialog__form" id="admin-form">
      <h2 id="admin-title">Admin sign in</h2>
      <p class="admin-dialog__text">Adding, editing and deleting needs the shared passcode.</p>
      <div class="field">
        <label for="admin-password">Passcode</label>
        <input id="admin-password" type="password" autocomplete="current-password" required>
      </div>
      <p class="admin-dialog__help" id="admin-help" role="status"></p>
      <div class="admin-dialog__actions">
        <button class="add__submit" type="submit">Sign in</button>
        <button class="textbtn" type="button" data-admin-cancel>Cancel</button>
      </div>
    </form>
  </dialog>
</body>
</html>
