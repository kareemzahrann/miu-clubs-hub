<?php
/**
 * PHP unit tests: single classes and functions of the backend, without the database or a web server.
 *
 *   php tests/unit/php/run.php        (or: npm run test:unit, which also runs the TypeScript unit tests)
 *
 * Results are written to tests/results/unit-php.json and summarised in docs/TESTING.md.
 */
declare(strict_types=1);

require __DIR__ . '/../../../backend/bootstrap.php';
require __DIR__ . '/UnitTest.php';

echo "PHP unit tests\n";
$t = UnitTest::class;

// ---- Accounts: student e-mail and password rules (SR-01, NFR-10)
UnitTest::case('UT-01', 'StudentEmail::parse', 'SR-01', 'Reads name, entry year and student ID from a student e-mail', 'kareem2401469@miuegypt.edu.eg', 'name kareem, year 24, ID 2401469',
    fn() => $t::equals(['name' => 'kareem', 'year' => 24, 'studentId' => '2401469'], StudentEmail::parse('kareem2401469@miuegypt.edu.eg')));
UnitTest::case('UT-02', 'StudentEmail::parse', 'SR-01', 'Rejects addresses that are not in the student format', 'kareem@miuegypt.edu.eg, kareem2401469@gmail.com, kareem240146@miuegypt.edu.eg', 'null for each',
    fn() => $t::equals([null, null, null], array_map([StudentEmail::class, 'parse'], ['kareem@miuegypt.edu.eg', 'kareem2401469@gmail.com', 'kareem240146@miuegypt.edu.eg'])));
UnitTest::case('UT-03', 'StudentEmail::error', 'SR-01', 'Accepts a valid student e-mail', 'laila2404517@miuegypt.edu.eg', 'no error (null)',
    fn() => $t::equals(null, StudentEmail::error('laila2404517@miuegypt.edu.eg')));
UnitTest::case('UT-04', 'StudentEmail::error', 'SR-01, NFR-09', 'Explains an entry year that is too old or in the future', 'omar1400001@…, omar9900001@…', 'message about the year, for both',
    fn() => $t::truthy(str_contains((string) StudentEmail::error('omar1400001@miuegypt.edu.eg'), 'year') && str_contains((string) StudentEmail::error('omar9900001@miuegypt.edu.eg'), 'year'), 'both explain the year'));
UnitTest::case('UT-05', 'PasswordPolicy::check', 'SR-01, NFR-10', 'Accepts a strong password', 'Strong@Pass1', 'accepted (no error)',
    fn() => (PasswordPolicy::check('Strong@Pass1') ?? 'accepted'));
UnitTest::case('UT-06', 'PasswordPolicy::check', 'SR-01, NFR-10', 'Refuses a short password', 'Ab1', 'error “at least 8 characters”',
    fn() => $t::throws('/at least 8 characters/', fn() => PasswordPolicy::check('Ab1')));
UnitTest::case('UT-07', 'PasswordPolicy::check', 'SR-01, NFR-10', 'Refuses a password with letters only', 'onlyletters', 'error “letters and at least one number or symbol”',
    fn() => $t::throws('/number or symbol/', fn() => PasswordPolicy::check('onlyletters')));

// ---- Input validation (NFR-09: clear messages)
UnitTest::case('UT-08', 'Validator::string', 'NFR-09', 'Trims the value and refuses an empty required field with a clear message', "['title' => '   '], label Title", 'error “Title is required.”',
    fn() => $t::throws('/^Title is required\.$/', fn() => Validator::string(['title' => '   '], 'title', 80, true, 'Title')));
UnitTest::case('UT-09', 'Validator::string', 'NFR-09', 'Refuses a value longer than the limit', '101 characters, limit 100', 'error “… can be up to 100 characters.”',
    fn() => $t::throws('/up to 100 characters/', fn() => Validator::string(['t' => str_repeat('a', 101)], 't', 100, true, 'Text')));
UnitTest::case('UT-10', 'Validator::oneOf', 'SR-06', 'Only accepts a value from the allowed list', "'Workshop' / 'Party' in [Workshop, Talk]", "'Workshop' returned; 'Party' refused",
    fn() => $t::equals('Workshop', Validator::oneOf('Workshop', ['Workshop', 'Talk'], 'event type')) . ' / ' . $t::throws('/Invalid event type/', fn() => Validator::oneOf('Party', ['Workshop', 'Talk'], 'event type')));
UnitTest::case('UT-11', 'Validator::isUrl', 'SR-12', 'Accepts web links only', 'https://miuegypt.edu.eg, javascript:alert(1), ftp://x', 'true, false, false',
    fn() => $t::equals([true, false, false], array_map([Validator::class, 'isUrl'], ['https://miuegypt.edu.eg', 'javascript:alert(1)', 'ftp://x'])));

// ---- Club recommendation quiz (SR-17 to SR-22, NFR-06)
$clubs = [['id' => 'theatre', 'quizTags' => ['performing']], ['id' => 'acpc', 'quizTags' => ['coding']], ['id' => 'robotics', 'quizTags' => ['coding']], ['id' => 'empty', 'quizTags' => []]];
$coding = array_map(function (array $q) {
    foreach ($q['options'] as $i => $o) {
        if (($o['points']['coding'] ?? 0) > 0) {
            return $i;
        }
    }
    return 0;
}, QuizService::QUESTIONS);
UnitTest::case('UT-12', 'QuizService::QUESTIONS', 'NFR-06, SR-18', 'The quiz has at most 12 questions and every option points to a known interest', '8 questions', '≤ 12 questions; all tags in QuizService::TAGS',
    fn() => $t::truthy(count(QuizService::QUESTIONS) <= 12 && array_reduce(QuizService::QUESTIONS, fn($ok, $q) => $ok && array_reduce($q['options'], fn($o2, $o) => $o2 && !array_diff(array_keys($o['points']), QuizService::TAGS), true), true), count(QuizService::QUESTIONS) . ' questions, all tags known'));
UnitTest::case('UT-13', 'QuizService::score', 'SR-19', 'Answers that lean to coding make the coding clubs win, tied, in list order', 'coding answers; clubs theatre, acpc, robotics (coding), empty', "top = ['acpc', 'robotics']",
    fn() => $t::equals(['acpc', 'robotics'], QuizService::score($coding, $clubs)['top']));
UnitTest::case('UT-14', 'QuizService::score', 'SR-18', 'A club without quiz categories scores 0 and is never recommended', 'same answers; club “empty” has no tags', 'score 0, not in top',
    fn() => $t::equals(0, QuizService::score($coding, $clubs)['scores']['empty']));
UnitTest::case('UT-15', 'QuizService::score', 'SR-22', 'No club is recommended when no club gets any points', 'all answers give points only to sports/volunteering; no such club', 'top = [] (page shows a message and the club list)',
    fn() => $t::equals([], QuizService::score(array_map(function (array $q) {
        foreach ($q['options'] as $i => $o) {
            if (!array_diff(array_keys($o['points']), ['sports', 'community'])) {
                return $i;
            }
        }
        return 0;
    }, QuizService::QUESTIONS), [['id' => 'acpc', 'quizTags' => ['coding']]])['top']));
UnitTest::case('UT-16', 'QuizService::maxPoints', 'SR-19', 'The best possible score equals the score of the best answers for that interest', "tags ['coding']", 'maxPoints = score of all-coding answers',
    fn() => $t::equals(QuizService::score($coding, [['id' => 'x', 'quizTags' => ['coding']]])['scores']['x'], QuizService::maxPoints(['coding'])));
UnitTest::case('UT-17', 'QuizService::cleanAnswers', 'SR-19, NFR-09', 'Refuses an incomplete quiz and an answer that does not exist', '[0, 0] / 8 answers with one = 99', 'two clear errors',
    fn() => $t::throws('/Answer every question/', fn() => QuizService::cleanAnswers([0, 0])) . ' / ' . $t::throws('/not valid/', fn() => QuizService::cleanAnswers(array_merge(array_fill(0, 7, 0), [99]))));

// ---- Uploads (SR-12) and privacy (NFR-12)
UnitTest::case('UT-18', 'AttachmentStore::sniff', 'SR-12', 'Recognises a file by its contents, not its name', 'bytes of a PDF, a PNG and a text file', "pdf, png, null",
    fn() => $t::equals(['pdf', 'png', null], [AttachmentStore::sniff("%PDF-1.4\n...")[0] ?? null, AttachmentStore::sniff("\x89PNG\r\n\x1a\n....")[0] ?? null, AttachmentStore::sniff('just some text')[0] ?? null]));
UnitTest::case('UT-19', 'StatePresenter::maskIds', 'NFR-12', 'Hides other students in an attendee list but keeps the count and the viewer', "['u1', 'me', 'u3'], viewer 'me'", "['hidden', 'me', 'hidden']",
    fn() => $t::equals(['hidden', 'me', 'hidden'], StatePresenter::maskIds(['u1', 'me', 'u3'], 'me')));
UnitTest::case('UT-20', 'Notifier::emailHtml', 'NFR-10', 'Escapes text in e-mails so names cannot inject HTML', "subject '<b>x</b>', body '<script>'", 'no raw <script> or <b> in the HTML',
    fn() => $t::truthy(!str_contains(Notifier::emailHtml('<b>x</b>', '<script>alert(1)</script>', null), '<script>') && !str_contains(Notifier::emailHtml('<b>x</b>', 'y', null), '<b>x'), 'text escaped'));

// ---- Recruitment deadline (SR-13)
$club = fn(array $r) => ['approval' => 'approved', 'recruitment' => json_encode($r)];
UnitTest::case('UT-21', 'ApplicationWorkflow::closedReason', 'SR-13', 'Accepts applications while recruitment is open and before the deadline', 'status open, deadline tomorrow', 'null (open)',
    fn() => $t::equals(null, ApplicationWorkflow::closedReason($club(['status' => 'open', 'deadline' => gmdate('c', time() + 86400)]))));
UnitTest::case('UT-22', 'ApplicationWorkflow::closedReason', 'SR-13', 'Refuses applications after the end date', 'status open, deadline yesterday', 'message “The recruitment period has ended …”',
    fn() => $t::truthy(str_contains((string) ApplicationWorkflow::closedReason($club(['status' => 'open', 'deadline' => gmdate('c', time() - 86400)])), 'has ended'), 'refused: period has ended'));

// ---- Structure (NFR-17)
UnitTest::case('UT-23', 'Router::ROUTES', 'NFR-17, SR-02', 'Every API action is handled by an existing controller method', count(Router::ROUTES) . ' routes', 'each route points to a public controller method',
    fn() => $t::truthy(array_reduce(Router::ROUTES, fn($ok, $r) => $ok && method_exists($r[0], $r[1]) && (new ReflectionMethod($r[0], $r[1]))->isPublic(), true), count(Router::ROUTES) . ' routes, all valid'));

exit(UnitTest::finish() > 0 ? 1 : 0);
