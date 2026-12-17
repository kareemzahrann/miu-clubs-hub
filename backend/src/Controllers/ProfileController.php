<?php
/**
 * Controller: the user's own profile and e-mail settings.
 */
declare(strict_types=1);

final class ProfileController
{
    public function setEmailNotifications(array $in)
    {
        $u = Auth::requireUser();
        q('UPDATE users SET email_notifications = ? WHERE id = ?', [empty($in['on']) ? 0 : 1, $u['id']]);
        return null;
    }

    public function updateProfile(array $in)
    {
        $u = Auth::requireUser();
        $patch = is_array($in['patch'] ?? null) ? $in['patch'] : [];
        $sets = [];
        $params = [];
        if (array_key_exists('name', $patch)) {
            $name = Validator::string($patch, 'name', 120, true, 'Name');
            if (mb_strlen($name) < 3) {
                throw new ApiError('Enter your full name.');
            }
            $sets[] = 'name = ?';
            $params[] = $name;
        }
        foreach (['faculty' => 120, 'year' => 60] as $k => $max) {
            if (array_key_exists($k, $patch)) {
                $sets[] = "$k = ?";
                $params[] = Validator::string($patch, $k, $max, false);
            }
        }
        if (array_key_exists('bio', $patch)) {
            $sets[] = 'bio = ?';
            $params[] = Validator::string($patch, 'bio', 600, false, 'Bio');
        }
        if (array_key_exists('skills', $patch)) {
            $sets[] = 'skills = ?';
            $params[] = jenc(Validator::stringList($patch, 'skills', 20, 40));
        }
        if (array_key_exists('interests', $patch)) {
            $sets[] = 'interests = ?';
            $params[] = jenc(array_values(array_intersect(Validator::stringList($patch, 'interests', 10, 60), ClubRepository::CATEGORIES)));
        }
        if (array_key_exists('avatar', $patch)) {
            $avatar = is_string($patch['avatar'] ?? null) ? trim($patch['avatar']) : '';
            if ($avatar !== '' && (!Validator::isUrl($avatar) || strlen($avatar) > 500)) {
                throw new ApiError('Photo link must start with https://');
            }
            $sets[] = 'avatar = ?';
            $params[] = $avatar === '' ? null : $avatar;
        }
        if ($sets) {
            $params[] = $u['id'];
            q('UPDATE users SET ' . implode(', ', $sets) . ' WHERE id = ?', $params);
        }
        return null;
    }
}
