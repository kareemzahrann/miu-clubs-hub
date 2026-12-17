<?php
/**
 * Small automatic database upgrades.
 *
 * Adds columns and tables introduced after the first schema.sql, so an existing database keeps
 * working after an update without re-importing the schema.
 */
declare(strict_types=1);

final class Schema
{
    public static function upgrade(): void
    {
        static $done = false;
        if ($done) {
            return;
        }
        $done = true;
        $hasLogo = (int) q_val("SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'clubs' AND COLUMN_NAME = 'logo'");
        if ($hasLogo === 0) {
            Database::connection()->exec('ALTER TABLE clubs ADD COLUMN logo VARCHAR(300) NULL AFTER cover');
        }
        if (!(int) q_val("SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'mail_requests'")) {
            Database::connection()->exec('CREATE TABLE mail_requests (id INT AUTO_INCREMENT PRIMARY KEY, ip VARCHAR(45) NOT NULL, kind VARCHAR(20) NOT NULL, requested_at DATETIME(3) NOT NULL, INDEX idx_mail_requests (ip, requested_at)) ENGINE=InnoDB');
        }
        if (!(int) q_val("SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'comments' AND COLUMN_NAME = 'edited_at'")) {
            Database::connection()->exec('ALTER TABLE comments ADD COLUMN edited_at DATETIME(3) NULL AFTER created_at');
        }
        if (!(int) q_val("SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'attachments'")) {
            Database::connection()->exec('CREATE TABLE attachments (id CHAR(24) NOT NULL PRIMARY KEY, user_id VARCHAR(40) NOT NULL, name VARCHAR(150) NOT NULL, mime VARCHAR(100) NOT NULL, ext VARCHAR(8) NOT NULL, size INT NOT NULL, created_at DATETIME(3) NOT NULL, INDEX idx_attachments_user (user_id)) ENGINE=InnoDB');
        }
        $hasQuiz = (int) q_val("SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'clubs' AND COLUMN_NAME = 'quiz_tags'");
        if ($hasQuiz === 0) {
            Database::connection()->exec('ALTER TABLE clubs ADD COLUMN quiz_tags TEXT NULL AFTER logo, ADD COLUMN quiz_reason VARCHAR(500) NULL AFTER quiz_tags');
            // The five original clubs keep the quiz matches they had before tags existed.
            $defaults = [
                'utopia' => ['organizing', 'You like organizing, bringing people together and making big days happen.'],
                'theatre' => ['performing', 'You enjoy performing, telling stories and working as a cast.'],
                'warsha' => ['art', 'You’re creative and like making things with your hands.'],
                'acpc' => ['coding', 'You enjoy logic, puzzles and solving hard problems.'],
                'tuners' => ['music', 'Music is a big part of your life and you’d enjoy performing it.'],
            ];
            foreach ($defaults as $id => [$tag, $reason]) {
                q('UPDATE clubs SET quiz_tags = ?, quiz_reason = ? WHERE id = ?', [jenc([$tag]), $reason, $id]);
            }
        }
    }
}
