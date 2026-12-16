<?php
// Copied into dist/api/ by `npm run build`. Lets Apache (XAMPP) serve the API next to the built app:
// http://localhost/<project-folder>/dist/  ->  API at  dist/api/<action>
require __DIR__ . '/../../backend/api/index.php';
