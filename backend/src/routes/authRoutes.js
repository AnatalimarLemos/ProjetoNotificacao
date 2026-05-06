const express = require('express');
const router = express.Router();
const AuthController = require('../controllers/AuthController');
const { autenticarToken } = require('../middleware/auth');

router.post('/login', AuthController.login);
router.get('/me', autenticarToken, AuthController.me);

module.exports = router;
