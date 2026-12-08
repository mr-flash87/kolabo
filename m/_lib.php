<?php
// KOLABO – stockage des images sur Hostinger (hors public_html, pour survivre aux déploiements)
if (basename($_SERVER['SCRIPT_FILENAME'] ?? '') === '_lib.php') { http_response_code(404); exit; }

const KB_SUPABASE_URL = 'https://qykundjfqlnoihfuzvng.supabase.co';
// Clé publique (anon) : déjà présente dans le site, pas un secret
const KB_SUPABASE_ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InF5a3VuZGpmcWxub2loZnV6dm5nIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYzMTkyNTEsImV4cCI6MjExMTg5NTI1MX0.VZSfHFgCFx0iVAl1b8W82opTAoOWUzb-5YZ2DKHV1bM';
const KB_BUCKETS = ['avatars', 'stats', 'chat', 'preuves'];
const KB_MAX_BYTES = 4 * 1024 * 1024;
const KB_MAX_PER_HOUR = 60;

function kb_root(): string {
  return dirname(__DIR__, 2) . '/kolabo-media';
}

function kb_json(int $code, array $data): void {
  http_response_code($code);
  header('Content-Type: application/json; charset=utf-8');
  header('Cache-Control: no-store');
  echo json_encode($data);
  exit;
}

function kb_http_get(string $url, array $headers, int $timeout = 10): array {
  $ch = curl_init($url);
  curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_HTTPHEADER => $headers, CURLOPT_TIMEOUT => $timeout, CURLOPT_FOLLOWLOCATION => false]);
  $body = curl_exec($ch);
  $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
  curl_close($ch);
  return [$code, $body === false ? '' : $body];
}

/** Ré-encode l'image (supprime tout contenu caché) en WebP, ou garde l'original si GD est absent. */
function kb_store_image(string $tmp, string $dir, int $maxSide): array {
  $info = @getimagesize($tmp);
  if (!$info || !in_array($info[2], [IMAGETYPE_JPEG, IMAGETYPE_PNG, IMAGETYPE_WEBP, IMAGETYPE_GIF], true)) return [null, 'Format non supporté (JPG, PNG ou WebP)'];
  if ($info[0] > 12000 || $info[1] > 12000) return [null, 'Image trop grande'];
  if (!is_dir($dir) && !@mkdir($dir, 0755, true)) return [null, 'Stockage indisponible'];
  $name = bin2hex(random_bytes(16));

  if (function_exists('imagecreatefromstring') && function_exists('imagewebp')) {
    $src = @imagecreatefromstring(file_get_contents($tmp));
    if (!$src) return [null, 'Image illisible'];
    [$w, $h] = [imagesx($src), imagesy($src)];
    $r = min(1, $maxSide / max($w, $h));
    $nw = max(1, (int) round($w * $r)); $nh = max(1, (int) round($h * $r));
    $dst = imagecreatetruecolor($nw, $nh);
    imagealphablending($dst, false); imagesavealpha($dst, true);
    imagecopyresampled($dst, $src, 0, 0, 0, 0, $nw, $nh, $w, $h);
    $file = "$name.webp";
    $ok = imagewebp($dst, "$dir/$file", 80);
    imagedestroy($src); imagedestroy($dst);
    if (!$ok) return [null, 'Erreur de compression'];
    return [$file, null];
  }
  $ext = [IMAGETYPE_JPEG => 'jpg', IMAGETYPE_PNG => 'png', IMAGETYPE_WEBP => 'webp', IMAGETYPE_GIF => 'gif'][$info[2]];
  $file = "$name.$ext";
  if (!@copy($tmp, "$dir/$file")) return [null, 'Erreur d\'enregistrement'];
  return [$file, null];
}
