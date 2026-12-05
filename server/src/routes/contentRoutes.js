const express = require('express');
const controller = require('../controllers/contentController');
const router = express.Router();
// The whole catalog is ~200 KB; app.js skips its small global JSON parser for this path.
const CONTENT_UPLOAD_PATH = '/content/upload';
router.get('/content', controller.getContent);
router.post(CONTENT_UPLOAD_PATH, controller.authorizeUpload, express.json({ limit: '10mb', strict: true }), controller.uploadContent);
router.post('/content/preview/end', controller.endPreview);
router.all('/content', (req, res) => res.status(405).set('Allow', 'GET, HEAD').json({ code: 'METHOD_NOT_ALLOWED' }));
router.all(CONTENT_UPLOAD_PATH, (req, res) => res.status(405).set('Allow', 'POST').json({ code: 'METHOD_NOT_ALLOWED' }));
module.exports = router;
