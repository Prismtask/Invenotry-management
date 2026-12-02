<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>DKIM House Inventory</title>
  <meta name="description" content="The DKIM House inventory register. Choose the warehouse or the training room.">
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
      <div class="search" role="search">
        <label class="visually-hidden" for="search-q">Search inventory</label>
        <svg class="search__icon" aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5">
          <circle cx="7" cy="7" r="4.25"/>
          <path d="m10.2 10.2 3.3 3.3"/>
        </svg>
        <input id="search-q" type="search" name="q" autocomplete="off" spellcheck="false" placeholder="Space name">
        <button class="search__clear" id="search-clear" type="button" aria-label="Clear search" hidden>
          <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5">
            <path d="M2 2l8 8M10 2l-8 8"/>
          </svg>
        </button>
      </div>
    </div>
  </header>

  <main class="container" id="main">
    <div class="page-head">
      <h1>Welcome to<br>DKIM House Inventory</h1>
      <p class="lead">Two spaces on the register, drawn at one scale.</p>
    </div>

    <section class="register" aria-label="Spaces on the register">
      <a class="room room--warehouse" data-room="warehouse" data-name="warehouse" href="warehouse.php">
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

      <a class="room room--training" data-room="training" data-name="training room" href="training-room.php">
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
</body>
</html>
