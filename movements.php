<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Stock movements, DKIM House Inventory</title>
  <meta name="description" content="The full DKIM House stock movement ledger, twenty entries per page.">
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
        <button class="adminbtn" id="admin-toggle" type="button">Admin</button>
      </div>
    </div>
  </header>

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
