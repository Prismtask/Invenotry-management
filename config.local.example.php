<?php
declare(strict_types=1);

// Copy this file to config.local.php and fill in the live database details.
// db.php loads config.local.php automatically when it exists.
//
// config.local.php is git-ignored and excluded from the FTP deploy, so it is
// never committed and never overwritten by GitHub Actions.
//
// InfinityFree example values (find them in the hosting control panel):
$host = "sql123.infinityfree.com";
$user = "if0_12345678";
$pass = "your-database-password";
$dbname = "if0_12345678_inventory";

// Admin passcode for add/edit/delete. Generate the hash with:
//   php -r "echo password_hash('your passcode', PASSWORD_DEFAULT), PHP_EOL;"
// then paste the resulting line here. Leave it empty to keep the register read-only.
$adminPasswordHash = '';
