<?php
// MinSkoleNyt på webhotellet.
// Denne fil lægges op én gang. Den henter selv den nyeste index.html fra GitHub
// og gemmer en kopi (kopi.html). Kan GitHub ikke nås, vises den seneste kopi.
$kilde = 'https://raw.githubusercontent.com/Rasmoney-ai/minskolenyt/main/index.html';
$kopi  = __DIR__ . '/kopi.html';
$tjek  = 120;   // sekunder mellem hvert tjek

clearstatcache();
if (!is_file($kopi) || time() - filemtime($kopi) > $tjek) {
    $laas = @fopen(__DIR__ . '/kopi.laas', 'c');
    if ($laas && flock($laas, is_file($kopi) ? LOCK_EX | LOCK_NB : LOCK_EX)) {
        if (is_file($kopi)) @touch($kopi);   // så andre besøgende ikke også henter
        $c = curl_init($kilde);
        curl_setopt_array($c, [CURLOPT_RETURNTRANSFER => true, CURLOPT_CONNECTTIMEOUT => 3, CURLOPT_TIMEOUT => 8,
            CURLOPT_USERAGENT => 'MinSkoleNyt', CURLOPT_PROTOCOLS => CURLPROTO_HTTPS]);
        $ny = curl_exec($c);
        // Brug kun filen, hvis den er kommet helt med
        if (curl_getinfo($c, CURLINFO_RESPONSE_CODE) === 200 && is_string($ny) && strpos($ny, 'id="avis-js"') && substr(rtrim($ny), -7) === '</html>') {
            if (@file_put_contents("$kopi.ny", $ny) === strlen($ny)) rename("$kopi.ny", $kopi);
        }
        flock($laas, LOCK_UN);
    }
}

header('Content-Type: text/html; charset=utf-8');
header('X-Content-Type-Options: nosniff');
if (!is_file($kopi)) {
    http_response_code(503); header('Retry-After: 60'); header('Cache-Control: no-store');
    exit('<!DOCTYPE html><html lang="da"><meta charset="utf-8"><title>MinSkoleNyt</title><p>MinSkoleNyt kan ikke hentes lige nu. Prøv igen om lidt.</p>');
}
$html = file_get_contents($kopi);
$etag = '"' . md5($html) . '"';
header('Cache-Control: no-cache'); header("ETag: $etag");   // browseren spørger altid, om der er nyt
if (strpos($_SERVER['HTTP_IF_NONE_MATCH'] ?? '', trim($etag, '"')) !== false) { http_response_code(304); exit; }
echo $html;
