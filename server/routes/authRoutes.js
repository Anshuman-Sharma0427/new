const express = require('express');
const router = express.Router();

const {
    signup,
    login,
    getGithubAuthStatus,
    getGithubAuthUrl,
    githubCallback,
    exchangeGithubCode
} = require('../controllers/authController');

// Public auth routes
router.post('/signup', signup);
router.post('/login', login);

// GitHub OAuth routes
router.get('/github/status', getGithubAuthStatus);
router.get('/github/url', getGithubAuthUrl);
router.get(['/github/callback', '/github/callback/'], githubCallback);
router.post('/github/exchange', exchangeGithubCode);

module.exports = router;