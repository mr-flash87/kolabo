<?php
// POST multipart : token (session Supabase), bucket, file  ->  { url }
require __DIR__ . '/_lib.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') kb_json(405, ['error' => 'Méthode non autorisée']);
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin && !preg_match('#^https://(kolabo\.pixelpub\.online|localhost(:\d+)?)$#', $origin)) kb_json(403, ['error' => 'Origine refusée']);

$token = $_POST['token'] ?? '';
$bucket = $_POST['bucket'] ?? '';
if (!in_array($bucket, KB_BUCKETS, true)) kb_json(400, ['error' => 'Dossier invalide']);
if (!preg_match('/^[A-Za-z0-9._-]{20,4000}$/', $token)) kb_json(401, ['error' => 'Session invalide, reconnectez-vous']);

// Vérifie la session auprès de Supabase
[$code, $body] = kb_http_get(KB_SUPABASE_URL . '/auth/v1/user', ['apikey: ' . KB_SUPABASE_ANON, 'Authorization: Bearer ' . $token]);
$user = json_decode($body, true);
$uid = $user['id'] ?? '';
if ($code !== 200 || !preg_match('/^[0-9a-f-]{36}$/', $uid)) kb_json(401, ['error' => 'Session expirée, reconnectez-vous']);

$f = $_FILES['file'] ?? null;
if (!$f || ($f['error'] ?? 1) !== UPLOAD_ERR_OK || !is_uploaded_file($f['tmp_name'])) kb_json(400, ['error' => 'Fichier manquant']);
if ($f['size'] > KB_MAX_BYTES) kb_json(413, ['error' => 'Image trop lourde (4 Mo max)']);

$dir = kb_root() . "/$bucket/$uid";
// Limite anti-abus : nombre d'envois par heure et par utilisateur
if (is_dir($dir)) {
  $recent = 0; $limit = time() - 3600;
  foreach (new DirectoryIterator($dir) as $it) if ($it->isFile() && $it->getMTime() > $limit) $recent++;
  if ($recent >= KB_MAX_PER_HOUR) kb_json(429, ['error' => 'Trop d\'envois, réessayez dans une heure']);
}

[$file, $err] = kb_store_image($f['tmp_name'], $dir, $bucket === 'avatars' ? 600 : 1600);
if (!$file) kb_json(400, ['error' => $err]);

kb_json(200, ['url' => "https://kolabo.pixelpub.online/m/f/$bucket/$uid/$file"]);
