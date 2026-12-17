<?php
/**
 * Front Controller: every API request enters through Router::handle() (called by backend/api/index.php).
 *
 * It reads the action name, applies the checks every request needs (method, CSRF header, known action),
 * hands the request to the controller method listed in ROUTES, and turns the result or any error into
 * the JSON answer. Controllers never deal with HTTP details themselves.
 *
 *   GET  api/state             the data the logged-in user may see
 *   GET  api/mailbox?to=...    demo inbox (demo mode only)
 *   GET  api/health            database check
 *   GET  api/media?f=...       an uploaded picture
 *   GET  api/attachment?id=... a file attached to an application
 *   POST api/<action>          an action from ROUTES  ->  { ok, value, data }  or  { ok: false, error }
 */
declare(strict_types=1);

final class Router
{
    /** POST actions: name => [controller class, method]. Anything not listed is rejected. */
    public const ROUTES = [
        // Accounts (AuthController, ProfileController)
        'login' => [AuthController::class, 'login'],
        'demoLogin' => [AuthController::class, 'demoLogin'],
        'logout' => [AuthController::class, 'logout'],
        'register' => [AuthController::class, 'register'],
        'resendActivation' => [AuthController::class, 'resendActivation'],
        'activateAccount' => [AuthController::class, 'activateAccount'],
        'requestPasswordReset' => [AuthController::class, 'requestPasswordReset'],
        'resetPassword' => [AuthController::class, 'resetPassword'],
        'changePassword' => [AuthController::class, 'changePassword'],
        'setEmailNotifications' => [ProfileController::class, 'setEmailNotifications'],
        'updateProfile' => [ProfileController::class, 'updateProfile'],
        // Quiz
        'saveQuizResult' => [QuizController::class, 'saveQuizResult'],
        // Posts and comments
        'toggleLike' => [PostController::class, 'toggleLike'],
        'toggleSave' => [PostController::class, 'toggleSave'],
        'createPost' => [PostController::class, 'createPost'],
        'updatePost' => [PostController::class, 'updatePost'],
        'deletePost' => [PostController::class, 'deletePost'],
        'addComment' => [CommentController::class, 'addComment'],
        'updateComment' => [CommentController::class, 'updateComment'],
        'deleteComment' => [CommentController::class, 'deleteComment'],
        // Clubs and memberships
        'joinClub' => [MembershipController::class, 'joinClub'],
        'leaveClub' => [MembershipController::class, 'leaveClub'],
        'updateClub' => [ClubController::class, 'updateClub'],
        'setClubApproval' => [ClubController::class, 'setClubApproval'],
        'createClub' => [ClubController::class, 'createClub'],
        'addClubManager' => [ClubController::class, 'addClubManager'],
        // Uploads
        'uploadImage' => [UploadController::class, 'uploadImage'],
        'uploadAttachment' => [UploadController::class, 'uploadAttachment'],
        // Application forms and recruitments
        'saveDraft' => [ApplicationController::class, 'saveDraft'],
        'deleteDraft' => [ApplicationController::class, 'deleteDraft'],
        'submitApplication' => [ApplicationController::class, 'submitApplication'],
        'withdrawApplication' => [ApplicationController::class, 'withdrawApplication'],
        'updateApplicationStatus' => [ApplicationController::class, 'updateApplicationStatus'],
        // Interviews
        'createSlots' => [InterviewController::class, 'createSlots'],
        'deleteSlot' => [InterviewController::class, 'deleteSlot'],
        'inviteToInterview' => [InterviewController::class, 'inviteToInterview'],
        'bookSlot' => [InterviewController::class, 'bookSlot'],
        'recordInterviewResult' => [InterviewController::class, 'recordInterviewResult'],
        // Events
        'createEvent' => [EventController::class, 'createEvent'],
        'updateEvent' => [EventController::class, 'updateEvent'],
        'cancelEvent' => [EventController::class, 'cancelEvent'],
        'setEventApproval' => [EventController::class, 'setEventApproval'],
        'registerEvent' => [EventRegistrationController::class, 'registerEvent'],
        'joinWaitlist' => [EventRegistrationController::class, 'joinWaitlist'],
        'leaveWaitlist' => [EventRegistrationController::class, 'leaveWaitlist'],
        'cancelRegistration' => [EventRegistrationController::class, 'cancelRegistration'],
        'confirmAttendance' => [EventRegistrationController::class, 'confirmAttendance'],
        'toggleAttendance' => [EventRegistrationController::class, 'toggleAttendance'],
        // Notifications and administration
        'markRead' => [NotificationController::class, 'markRead'],
        'markUnread' => [NotificationController::class, 'markUnread'],
        'markAllRead' => [NotificationController::class, 'markAllRead'],
        'deleteNotification' => [NotificationController::class, 'deleteNotification'],
        'setUserStatus' => [AdminController::class, 'setUserStatus'],
        'resetDemo' => [AdminController::class, 'resetDemo'],
    ];

    public static function handle(): never
    {
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: no-store');
        header('X-Content-Type-Options: nosniff');
        header('Referrer-Policy: same-origin');
        try {
            date_default_timezone_set('UTC');
            mb_internal_encoding('UTF-8');
            [$action, $method] = self::target();
            if ($method === 'GET') {
                self::get($action);
            }
            self::post($action, $method);
        } catch (ApiError $e) {
            Response::json(['ok' => false, 'error' => $e->getMessage()], $e->status);
        } catch (PDOException $e) {
            error_log('[miu-clubs-hub] ' . $e->getMessage());
            $msg = str_contains($e->getMessage(), 'SQLSTATE[HY000] [2002]') || str_contains($e->getMessage(), '[1049]')
                ? 'The database is not reachable. Start MySQL and import backend/database/schema.sql.'
                : 'A database error occurred. Please try again.';
            Response::json(['ok' => false, 'error' => $msg], 500);
        } catch (Throwable $e) {
            error_log('[miu-clubs-hub] ' . $e);
            Response::json(['ok' => false, 'error' => 'Something went wrong on the server. Please try again.'], 500);
        }
    }

    /** The action name (from /api/<action> or ?action=<action>) and the HTTP method. */
    private static function target(): array
    {
        $path = parse_url($_SERVER['REQUEST_URI'] ?? '', PHP_URL_PATH) ?: '';
        $action = $_GET['action'] ?? (preg_match('#/api/([A-Za-z]+)/?$#', $path, $m) ? $m[1] : '');
        return [(string) $action, $_SERVER['REQUEST_METHOD'] ?? 'GET'];
    }

    private static function get(string $action): never
    {
        if ($action === 'media') {
            ImageStore::serve();
        }
        if ($action === 'health') {
            $ok = (int) q_val('SELECT 1') === 1;
            Response::json(['ok' => $ok, 'db' => $ok ? 'connected' : 'error', 'demoMode' => (bool) config('demo_mode')]);
        }
        Schema::upgrade();
        Auth::start();
        if ($action === 'attachment') {
            AttachmentStore::serve();
        }
        if ($action === 'state' || $action === '') {
            ReminderService::sendDue();
            $me = Auth::user(true);
            Response::json(['ok' => true, 'userId' => $me['id'] ?? null, 'demoMode' => (bool) config('demo_mode'), 'mailEnabled' => Notifier::mailEnabled(), 'data' => StatePresenter::build($me)]);
        }
        if ($action === 'mailbox') {
            Response::json(['ok' => true, 'value' => (new AdminController())->mailbox([])]);
        }
        Response::json(['ok' => false, 'error' => 'Not found.'], 404);
    }

    private static function post(string $action, string $method): never
    {
        if ($method !== 'POST') {
            Response::json(['ok' => false, 'error' => 'Method not allowed.'], 405);
        }
        // CSRF protection: browsers only send this custom header from our own pages
        // (a cross-site form can't set it, and cross-site fetch needs CORS, which we don't allow).
        if (($_SERVER['HTTP_X_REQUESTED_WITH'] ?? '') !== 'MIUClubsHub') {
            Response::json(['ok' => false, 'error' => 'Missing request header.'], 403);
        }
        if (!isset(self::ROUTES[$action])) {
            Response::json(['ok' => false, 'error' => 'Unknown action.'], 404);
        }
        Schema::upgrade();
        Auth::start();
        [$class, $fn] = self::ROUTES[$action];
        Response::withState((new $class())->$fn(body()));
    }
}
