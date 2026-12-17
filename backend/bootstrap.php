<?php
/**
 * Loads the backend: helper functions and a class autoloader for backend/src/.
 *
 * The backend follows MVC:
 *   src/Controllers/  one controller per module (Auth, Clubs, Posts, Events, Applications, Interviews, Quiz, ...)
 *   src/Models/       repositories that read and write the MySQL tables
 *   src/Views/        StatePresenter: the JSON the React app receives
 *   src/Services/     shared rules and tools (notifications, mail, uploads, quiz, recruitment workflow)
 *   src/Security/     sessions, role checks, password and e-mail rules
 *   src/Core/         database, routing (front controller), responses, validation
 * See docs/ARCHITECTURE.md for the design patterns used.
 */
declare(strict_types=1);

require_once __DIR__ . '/src/Core/helpers.php';

spl_autoload_register(static function (string $class): void {
    static $map = null;
    if ($map === null) {
        $map = [];
        $it = new RecursiveIteratorIterator(new RecursiveDirectoryIterator(__DIR__ . '/src', FilesystemIterator::SKIP_DOTS));
        foreach ($it as $file) {
            if ($file->getExtension() === 'php') {
                $map[$file->getBasename('.php')] = $file->getPathname();
            }
        }
    }
    if (isset($map[$class])) {
        require_once $map[$class];
    }
});
