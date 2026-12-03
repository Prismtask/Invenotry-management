<?php
$pageTitle = 'Stock movements, DKIM House Inventory';
$pageDescription = 'The full DKIM House stock movement ledger, twenty entries per page.';
require __DIR__ . '/partials/header.php';
?>

  <main class="container" id="main">
    <div class="page-head">
      <h1>Stock movements</h1>
      <span class="dims num" data-ledger-total></span>
    </div>

    <section class="ledger" aria-label="All stock movements">
      <p class="ledger__note" data-ledger-note>Loading movements…</p>
      <div class="ledger__scroll" data-ledger-scroll hidden>
        <table class="stock__table ledger__table">
          <thead>
            <tr>
              <th scope="col">When</th>
              <th scope="col">Item</th>
              <th scope="col" class="num">Change</th>
              <th scope="col">Room / location</th>
              <th scope="col">Status</th>
              <th scope="col">Authorizer</th>
              <th scope="col">Note</th>
            </tr>
          </thead>
          <tbody data-ledger-body></tbody>
        </table>
      </div>
      <div class="pager" data-ledger-pager hidden>
        <button class="textbtn" type="button" data-ledger-prev>Previous</button>
        <span class="pager__status num" data-ledger-page></span>
        <button class="textbtn" type="button" data-ledger-next>Next</button>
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
