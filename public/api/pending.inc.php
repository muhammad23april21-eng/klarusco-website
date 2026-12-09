<?php
/**
 * Klarus & Co — shared by contact.php and booking.php (not an endpoint).
 *
 * A Contact Us enquiry waits here until the visitor chooses an option in the contact-options popup:
 *   - Contact via Email / WhatsApp, closing the popup or leaving the page → contact.php (stage "notify")
 *     emails the normal enquiry to the business;
 *   - Book a Meeting → booking.php sends ONE combined email (enquiry + meeting) instead.
 * Enquiries nobody picked up within PENDING_MAX_AGE are emailed by contact.php on its next request.
 *
 * No database: one JSON file per enquiry in private/pending/ (next to mail.ini, outside public_html).
 * Claiming an enquiry renames its file, so each enquiry is emailed exactly once.
 */

declare(strict_types=1);

if (realpath((string) ($_SERVER['SCRIPT_FILENAME'] ?? '')) === __FILE__) {
    http_response_code(404);
    exit;
}

const PENDING_MAX_AGE = 1800; // seconds

/** private/pending next to mail.ini, or null when it cannot be used (the caller then emails at once). */
function pending_dir(string $configPath): ?string
{
    $dir = dirname($configPath) . '/pending';
    if (!is_dir($dir) && !@mkdir($dir, 0700, true)) return null;
    return is_writable($dir) ? $dir : null;
}

function pending_save(string $dir, string $id, array $data): bool
{
    return @file_put_contents("$dir/$id.json", json_encode($data), LOCK_EX) !== false;
}

/**
 * Take an enquiry for sending. Only one request can win the rename, so a second claim gets null.
 * @return array{path: string, claimed: string, data: array}|null
 */
function pending_claim(string $dir, string $id, string $how = 'enquiry'): ?array
{
    if (!preg_match('/^[0-9a-f]{32}$/', $id)) return null;
    $path = "$dir/$id.json";
    $claimed = "$path.sending-$how-" . bin2hex(random_bytes(4));
    if (!is_file($path) || !@rename($path, $claimed)) return null;
    $data = json_decode((string) @file_get_contents($claimed), true);
    if (!is_array($data) || !is_array($data['d'] ?? null)) {
        @unlink($claimed);
        return null;
    }
    return ['path' => $path, 'claimed' => $claimed, 'data' => $data];
}

/** Sending failed: put the enquiry back so it is retried. */
function pending_release(array $claim): void
{
    @rename($claim['claimed'], $claim['path']);
}

/**
 * Sent: remove the enquiry and leave a small marker (no personal data) saying how it was sent,
 * "enquiry" or "meeting", so a repeated request for the same enquiry is not emailed again.
 */
function pending_done(array $claim, string $how = 'enquiry'): void
{
    @unlink($claim['claimed']);
    @file_put_contents(substr($claim['path'], 0, -strlen('.json')) . '.done', $how);
}

/** How an enquiry was sent or is being sent right now ("enquiry" / "meeting"), or '' if unknown. */
function pending_marker(string $dir, string $id): string
{
    if (!preg_match('/^[0-9a-f]{32}$/', $id)) return '';
    if (is_file("$dir/$id.done")) return trim((string) @file_get_contents("$dir/$id.done"));
    if (glob("$dir/$id.json.sending-meeting-*")) return 'meeting'; // a meeting request is being sent
    return '';
}

function pending_discard(string $dir, string $id): void
{
    if (preg_match('/^[0-9a-f]{32}$/', $id)) @unlink("$dir/$id.json");
}

/** Claims every enquiry older than PENDING_MAX_AGE. */
function pending_stale(string $dir): array
{
    $claims = [];
    foreach (glob("$dir/*.done") ?: [] as $marker) {
        if ((int) @filemtime($marker) < time() - 86400) @unlink($marker); // markers are kept for a day
    }
    foreach (glob("$dir/*.json") ?: [] as $file) {
        if ((int) @filemtime($file) > time() - PENDING_MAX_AGE) continue;
        $claim = pending_claim($dir, basename($file, '.json'));
        if ($claim !== null) $claims[] = $claim;
    }
    return $claims;
}

/** The Contact Us form fields, exactly as listed in the business enquiry email. */
function enquiry_details(array $d, array $resources): string
{
    $or = fn($v): string => (string) $v !== '' ? (string) $v : 'Not provided';
    $resLines = '';
    if ($resources) {
        $measure = (string) ($d['resourceMeasure'] ?? '');
        $resLines = 'Resources' . ($measure !== '' ? " ($measure)" : '') . ":\n";
        foreach ($resources as [$n, $v]) $resLines .= "  - $n" . ($v !== null ? ": $v" : '') . "\n";
    }
    return "Company name:        {$or($d['companyName'] ?? '')}\n"
        . "Country:             {$or($d['country'] ?? '')}\n"
        . "Representative name: {$or($d['representativeName'] ?? '')}\n"
        . "Email:               " . ($d['email'] ?? '') . "\n"
        . "Contact number:      " . ($d['contactNumber'] ?? '') . "\n"
        . "Business type:       {$or($d['businessType'] ?? '')}\n"
        . "System in use:       {$or($d['systemInUse'] ?? '')}\n"
        . "Plan model:          {$or($d['planModel'] ?? '')}\n"
        . ($resLines !== '' ? "\n" . $resLines : '')
        . "\nRequirements:\n" . $or($d['requirements'] ?? '') . "\n";
}
