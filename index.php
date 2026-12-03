<?php
$pageTitle = 'DKIM House Inventory';
$pageDescription = 'The DKIM House inventory register. Choose the warehouse or the training room.';
$searchPlaceholder = 'Space name';
require __DIR__ . '/partials/header.php';
?>

  <main class="container" id="main">
    <div class="page-head">
      <h1>Welcome to<br>DKIM House Inventory</h1>
      <p class="lead">Two spaces on the register, drawn at one scale.</p>
    </div>

    <section class="dash" aria-labelledby="dash-title">
      <h2 class="visually-hidden" id="dash-title">Register dashboard</h2>
      <div class="dash__grid">
        <article class="dash__panel dash__panel--wide">
          <h3>Register at a glance</h3>
          <dl class="dash-kpis">
            <div><dt>Item lines</dt><dd class="num" data-dash-lines>—</dd></div>
            <div><dt>Total units</dt><dd class="num" data-dash-units>—</dd></div>
            <div><dt>Needs attention</dt><dd class="num" data-dash-attention>—</dd></div>
            <div><dt>Attachments</dt><dd class="num" data-dash-files>—</dd></div>
          </dl>
        </article>

        <article class="dash__panel">
          <h3>Status</h3>
          <ul class="dash-status">
            <li class="dash-status__row dash-status__row--in_stock">
              <span class="stock__status stock__status--in_stock">In stock</span>
              <span class="num" data-dash-in-stock>—</span>
              <span class="dash-status__bar"><span data-dash-bar-in-stock></span></span>
            </li>
            <li class="dash-status__row dash-status__row--in_use">
              <span class="stock__status stock__status--in_use">In use</span>
              <span class="num" data-dash-in-use>—</span>
              <span class="dash-status__bar"><span data-dash-bar-in-use></span></span>
            </li>
            <li class="dash-status__row dash-status__row--to_label">
              <span class="stock__status stock__status--to_label">To label</span>
              <span class="num" data-dash-to-label>—</span>
              <span class="dash-status__bar"><span data-dash-bar-to-label></span></span>
            </li>
          </ul>
        </article>

        <article class="dash__panel">
          <h3>Spaces</h3>
          <ul class="dash-rooms">
            <li><span>Warehouse</span><span class="dash-rooms__value num" data-dash-warehouse>—</span></li>
            <li><span>Training room</span><span class="dash-rooms__value num" data-dash-training>—</span></li>
          </ul>
        </article>

        <article class="dash__panel dash__panel--wide">
          <h3>Recent movements</h3>
          <div class="dash-activity" data-dash-activity>
            <p class="dash__note">Loading movements…</p>
          </div>
          <div class="dash__foot">
            <a class="textbtn" href="movements">View all movements</a>
          </div>
        </article>
      </div>
    </section>

    <section class="register" aria-label="Spaces on the register">
      <a class="room room--warehouse" data-room="warehouse" data-name="warehouse" href="warehouse">
        <div class="room__head">
          <h2>Warehouse</h2>
          <span class="room__dims num" data-size>6.07 × 8.05 × 4.2&nbsp;m</span>
        </div>
        <figure class="board" aria-hidden="true">
          <div class="plan plan--warehouse">
            <span class="plan__dim plan__dim--top"><span class="dim__value num">6&nbsp;m</span></span>
            <span class="plan__dim plan__dim--side"><span class="dim__value num">6&nbsp;m</span></span>
            <span class="plan__room"></span>
          </div>
        </figure>
        <span class="room__foot"><span>Open register</span><span class="room__count num" data-count></span></span>
      </a>

      <a class="room room--training" data-room="training" data-name="training room" href="training-room">
        <div class="room__head">
          <h2>Training room</h2>
          <span class="room__dims num" data-size>2.04 × 9.6 × 3.5&nbsp;m</span>
        </div>
        <figure class="board" aria-hidden="true">
          <div class="plan plan--training">
            <span class="plan__dim plan__dim--top"><span class="dim__value num">2&nbsp;m</span></span>
            <span class="plan__dim plan__dim--side"><span class="dim__value num">8&nbsp;m</span></span>
            <span class="plan__room"></span>
          </div>
        </figure>
        <span class="room__foot"><span>Open register</span><span class="room__count num" data-count></span></span>
      </a>

      <div class="empty" id="empty" hidden>
        <p>No space matches “<span id="empty-q"></span>”.</p>
        <button class="textbtn" id="empty-clear" type="button">Clear search</button>
      </div>
    </section>

    <div class="scale" aria-hidden="true">
      <span class="scale__bar"></span>
      <span class="scale__label num">1 m</span>
    </div>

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
