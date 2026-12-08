<?php
// Sert une image stockée : /m/f/<bucket>/<uid>/<nom>.<ext>
require __DIR__ . '/_lib.php';

$p = $_GET['p'] ?? '';
if (!preg_match('#^(avatars|stats|chat|preuves)/([0-9a-f-]{36})/([0-9a-f]{32})\.(webp|jpg|png|gif)$#', $p, $m)) { http_response_code(404); exit; }
$path = kb_root() . '/' . $p;
if (!is_file($path)) { http_response_code(404); exit; }

$types = ['webp' => 'image/webp', 'jpg' => 'image/jpeg', 'png' => 'image/png', 'gif' => 'image/gif'];
$etag = '"' . $m[3] . '"';
header('Cache-Control: public, max-age=31536000, immutable');
header('ETag: ' . $etag);
header('X-Content-Type-Options: nosniff');
header("Content-Security-Policy: default-src 'none'");
if (($_SERVER['HTTP_IF_NONE_MATCH'] ?? '') === $etag) { http_response_code(304); exit; }
header('Content-Type: ' . $types[$m[4]]);
header('Content-Length: ' . filesize($path));
readfile($path);
