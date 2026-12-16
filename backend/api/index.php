<?php
/**
 * MIU Clubs Hub REST API: front controller.
 *
 *   GET  /api/state            -> { ok, user, data }      the data the logged-in user may see
 *   GET  /api/mailbox?to=...   -> { ok, value }           demo inbox (demo mode only)
 *   GET  /api/health           -> { ok, db }
 *   GET  /api/media?f=...      -> an uploaded image (post photo or club logo)
 *   GET  /api/attachment?id=.. -> a file attached to an application (applicant, its club's manager, admin)
 *   POST /api/<action>         -> { ok, value?, data }    or { ok: false, error }
 *
 * Every POST runs the action's validation and permission checks, then returns the
 * refreshed data so the React app stays in sync with the database.
 */
declare(strict_types=1);

require __DIR__ . '/../lib/core.php';
require __DIR__ . '/../lib/auth.php';
require __DIR__ . '/../lib/notify.php';
require __DIR__ . '/../lib/state.php';
require __DIR__ . '/../lib/uploads.php';
require __DIR__ . '/../actions/auth.php';
require __DIR__ . '/../actions/content.php';
require __DIR__ . '/../actions/applications.php';
require __DIR__ . '/../actions/events.php';
require __DIR__ . '/../actions/admin.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: same-origin');

function respond(array $payload, int $status = 200): never
{
    http_response_code($status);
    $json = jenc($payload);
    // E-mails queued by a successful action (notification copies) are sent after this answer
    // reaches the browser. After a failed action they are dropped, because its changes were undone.
    $sendMail = !empty($payload['ok']) && mail_queue() && mail_enabled();
    if ($sendMail) {
        header('Content-Length: ' . strlen($json));
        header('Connection: close');
    }
    echo $json;
    if ($sendMail) {
        deliver_mail_later();
    }
    exit;
}

/** Actions callable with POST. Anything not listed here is rejected. */
const ACTIONS = [
    // accounts
    'login', 'demoLogin', 'logout', 'register', 'resendActivation', 'activateAccount', 'requestPasswordReset',
    'resetPassword', 'changePassword', 'setEmailNotifications', 'saveQuizResult', 'updateProfile',
    // posts & clubs
    'toggleLike', 'toggleSave', 'addComment', 'createPost', 'updatePost', 'deletePost',
    'joinClub', 'leaveClub', 'updateClub', 'setClubApproval', 'createClub', 'addClubManager', 'uploadImage', 'uploadAttachment',
    // recruitment
    'saveDraft', 'deleteDraft', 'submitApplication', 'withdrawApplication', 'updateApplicationStatus',
    'createSlots', 'deleteSlot', 'inviteToInterview', 'bookSlot', 'recordInterviewResult',
    // events
    'registerEvent', 'joinWaitlist', 'leaveWaitlist', 'cancelRegistration', 'confirmAttendance',
    'createEvent', 'updateEvent', 'cancelEvent', 'setEventApproval', 'toggleAttendance',
    // notifications & admin
    'markRead', 'markUnread', 'markAllRead', 'deleteNotification', 'setUserStatus', 'resetDemo',
];

try {
    date_default_timezone_set('UTC');
    mb_internal_encoding('UTF-8');

    // Action name: /api/<action> (path) or api/index.php?action=<action>
    $path = parse_url($_SERVER['REQUEST_URI'] ?? '', PHP_URL_PATH) ?: '';
    $action = $_GET['action'] ?? (preg_match('#/api/([A-Za-z]+)/?$#', $path, $m) ? $m[1] : '');
    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

    if ($action === 'media' && $method === 'GET') {
        serve_media();
    }
    if ($action === 'attachment' && $method === 'GET') {
        ensure_schema();
        start_session();
        serve_attachment();
    }

    if ($action === 'health') {
        $ok = (int) q_val('SELECT 1') === 1;
        respond(['ok' => $ok, 'db' => $ok ? 'connected' : 'error', 'demoMode' => (bool) config('demo_mode')]);
    }

    ensure_schema();
    start_session();

    if ($method === 'GET') {
        if ($action === 'state' || $action === '') {
            send_due_reminders();
            $me = current_user(true);
            respond(['ok' => true, 'userId' => $me['id'] ?? null, 'demoMode' => (bool) config('demo_mode'), 'mailEnabled' => mail_enabled(), 'data' => build_state($me)]);
        }
        if ($action === 'mailbox') {
            respond(['ok' => true, 'value' => action_mailbox([])]);
        }
        respond(['ok' => false, 'error' => 'Not found.'], 404);
    }

    if ($method !== 'POST') {
        respond(['ok' => false, 'error' => 'Method not allowed.'], 405);
    }
    // CSRF protection: browsers only send this custom header from our own pages
    // (a cross-site form can't set it, and cross-site fetch needs CORS, which we don't allow).
    if (($_SERVER['HTTP_X_REQUESTED_WITH'] ?? '') !== 'MIUClubsHub') {
        respond(['ok' => false, 'error' => 'Missing request header.'], 403);
    }
    if (!in_array($action, ACTIONS, true)) {
        respond(['ok' => false, 'error' => 'Unknown action.'], 404);
    }

    $value = ('action_' . $action)(body());
    $me = current_user(true);
    respond(['ok' => true, 'value' => $value, 'userId' => $me['id'] ?? null, 'data' => build_state($me)]);
} catch (ApiError $e) {
    respond(['ok' => false, 'error' => $e->getMessage()], $e->status);
} catch (PDOException $e) {
    error_log('[miu-clubs-hub] ' . $e->getMessage());
    $msg = str_contains($e->getMessage(), 'SQLSTATE[HY000] [2002]') || str_contains($e->getMessage(), '[1049]')
        ? 'The database is not reachable. Start MySQL and import backend/database/schema.sql.'
        : 'A database error occurred. Please try again.';
    respond(['ok' => false, 'error' => $msg], 500);
} catch (Throwable $e) {
    error_log('[miu-clubs-hub] ' . $e);
    respond(['ok' => false, 'error' => 'Something went wrong on the server. Please try again.'], 500);
}
