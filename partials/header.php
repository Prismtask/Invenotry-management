<?php
declare(strict_types=1);

/**
 * Shared document head and top bar for every page.
 *
 * Set these before including the file:
 *
 *   $pageTitle         — text for <title> and the browser tab
 *   $pageDescription   — <meta name="description"> text
 *   $searchPlaceholder — placeholder for the search box; leave it unset (or
 *                        null) on pages without search
 */

$pageTitle = $pageTitle ?? 'DKIM House Inventory';
$pageDescription = $pageDescription ?? '';
$searchPlaceholder = $searchPlaceholder ?? null;
$root = dirname(__DIR__);
?>
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title><?= htmlspecialchars($pageTitle, ENT_QUOTES, 'UTF-8') ?></title>
  <meta name="description" content="<?= htmlspecialchars($pageDescription, ENT_QUOTES, 'UTF-8') ?>">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@600&family=IBM+Plex+Mono:wght@500&family=IBM+Plex+Sans:wght@400;500&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="styles.css?v=<?= (int) filemtime($root . '/styles.css') ?>">
  <script src="app.js?v=<?= (int) filemtime($root . '/app.js') ?>" defer></script>
</head>
<body>
  <header class="topbar">
    <div class="container topbar__inner">
      <a class="brand" href="./" aria-label="DKIM House Inventory home">
        <img src="dki_logo.png" width="46" height="40" alt="">
      </a>
      <div class="topbar__side">
<?php if ($searchPlaceholder !== null): ?>
        <div class="search" role="search">
          <label class="visually-hidden" for="search-q">Search inventory</label>
          <svg class="search__icon" aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5">
            <circle cx="7" cy="7" r="4.25"/>
            <path d="m10.2 10.2 3.3 3.3"/>
          </svg>
          <input id="search-q" type="search" name="q" autocomplete="off" spellcheck="false" placeholder="<?= htmlspecialchars($searchPlaceholder, ENT_QUOTES, 'UTF-8') ?>">
          <button class="search__clear" id="search-clear" type="button" aria-label="Clear search" hidden>
            <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5">
              <path d="M2 2l8 8M10 2l-8 8"/>
            </svg>
          </button>
        </div>
<?php endif; ?>
        <button class="adminbtn" id="admin-toggle" type="button">Admin</button>
      </div>
    </div>
  </header>
