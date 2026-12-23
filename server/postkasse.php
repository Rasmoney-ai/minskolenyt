<?php
// Postkassen: her mødes telefonen og computeren, når et foto sendes fra mobilen til en artikel.
// Læg filen i samme mappe som index.php. Slet den (eller sæt $aaben til false), så forsvinder funktionen fra siden.
//
// Telefonen krypterer billedet, før det sendes. Nøglen står kun i QR-koden og kommer aldrig herhen,
// så serveren kan ikke se billedet. Der gemmes hverken navne, titler eller IP-adresser.
$aaben  = true;
$levetid = 15 * 60;             // sekunder, en QR-kode gælder
$maks   = 3 * 1024 * 1024;      // bytes pr. billede
$antal  = 200;                  // åbne QR-koder på samme tid, så ingen kan fylde webhotellet
$mappe  = __DIR__ . '/postkasse-data';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
function svar(int $kode, array $j): void { http_response_code($kode); exit(json_encode($j)); }

if (!$aaben) svar(404, ['ok' => false]);
// Den særlige header kan andre hjemmesider ikke sende med, så kun vores egen side kan bruge postkassen
if ($_SERVER['REQUEST_METHOD'] !== 'POST' || ($_SERVER['HTTP_X_POSTKASSE'] ?? '') !== '1') svar(405, ['ok' => false]);

if (!is_dir($mappe) && !@mkdir($mappe, 0700) && !is_dir($mappe)) svar(500, ['ok' => false]);
if (!is_file("$mappe/.htaccess")) @file_put_contents("$mappe/.htaccess", "Require all denied\n");
if (!is_file("$mappe/index.html")) @file_put_contents("$mappe/index.html", '');

// Ryd op ved hvert besøg: alt, der er for gammelt, slettes
clearstatcache();
foreach (glob("$mappe/*.brev") ?: [] as $f) {
    if (time() - (int)@filemtime($f) > $levetid) { @unlink($f); @unlink(substr($f, 0, -5) . '.foto'); }
}
foreach (glob("$mappe/*.foto") ?: [] as $f) if (!is_file(substr($f, 0, -5) . '.brev')) @unlink($f);

$a = $_GET['a'] ?? '';
if ($a === 'klar') svar(200, ['ok' => true]);

if ($a === 'ny') {              // computeren åbner en postkasse
    if (count(glob("$mappe/*.brev") ?: []) >= $antal) svar(503, ['ok' => false]);
    $id = bin2hex(random_bytes(16)); $hent = bin2hex(random_bytes(16));
    // Filnavnet er et aftryk af koden, så man ikke kan bruge en liste over filerne til noget
    if (@file_put_contents("$mappe/" . hash('sha256', $id) . '.brev', hash('sha256', $hent)) === false) svar(500, ['ok' => false]);
    svar(200, ['ok' => true, 'id' => $id, 'hent' => $hent, 'sekunder' => $levetid]);
}

$id = (string)($_SERVER['HTTP_X_ID'] ?? '');
if (!preg_match('/^[a-f0-9]{32}$/', $id)) svar(400, ['ok' => false]);
$brev = "$mappe/" . hash('sha256', $id) . '.brev';
$foto = substr($brev, 0, -5) . '.foto';
$h = @fopen($brev, 'r');
if (!$h) svar(410, ['ok' => false]);            // brugt, lukket eller for gammel

if ($a === 'aaben') svar(is_file($foto) ? 410 : 200, ['ok' => !is_file($foto)]);

if ($a === 'laeg') {            // telefonen lægger ét billede i
    $data = (string)file_get_contents('php://input', false, null, 0, $maks + 1);
    if (strlen($data) > $maks) svar(413, ['ok' => false]);
    if (strlen($data) < 29) svar(400, ['ok' => false]);
    flock($h, LOCK_EX); clearstatcache();
    if (is_file($foto) || !is_file($brev)) svar(410, ['ok' => false]);
    if (@file_put_contents("$foto.ny", $data) !== strlen($data) || !rename("$foto.ny", $foto)) { @unlink("$foto.ny"); svar(500, ['ok' => false]); }
    svar(200, ['ok' => true]);
}

// Resten må kun den computer, der åbnede postkassen
if (!hash_equals((string)stream_get_contents($h), hash('sha256', (string)($_SERVER['HTTP_X_HENT'] ?? '')))) svar(403, ['ok' => false]);
if ($a === 'hent') {
    if (!is_file($foto)) svar(200, ['ok' => true, 'venter' => true]);
    header('Content-Type: application/octet-stream');
    readfile($foto); exit;
}
if ($a === 'slet') { flock($h, LOCK_EX); @unlink($foto); @unlink($brev); svar(200, ['ok' => true]); }
svar(400, ['ok' => false]);
