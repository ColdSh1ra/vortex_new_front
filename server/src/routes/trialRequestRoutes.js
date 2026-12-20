const express = require('express');
const trialRequestController = require('../controllers/trialRequestController');
const { CLIENT_ORIGINS } = require('../config/constants');
const { createRateLimiter } = require('../services/rateLimiter');

const router = express.Router();
// 5 requests per IP address per 10 minutes, shared by all function instances (see rateLimiter).
const ipLimiter = createRateLimiter({ name: 'ip', windowMs: 10 * 60 * 1000, max: 5 });

function requireAllowedOrigin(req, res, next) {
  res.set('Cache-Control', 'no-store');
  const origin = req.get('origin');
  if (origin && !CLIENT_ORIGINS.includes(origin)) {
    return res.status(403).json({ message: 'Запит з цього джерела заборонено.' });
  }

  return next();
}

async function rateLimitTrialRequests(req, res, next) {
  if (await ipLimiter.isLimited(req.ip)) {
    return res.status(429).json({
      message: 'Забагато спроб. Спробуйте ще раз пізніше.',
    });
  }
  await ipLimiter.record(req.ip);
  return next();
}

router.post(
  '/trial-request',
  requireAllowedOrigin,
  rateLimitTrialRequests,
  trialRequestController.submitTrialRequest,
);

module.exports = router;
