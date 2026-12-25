const router = require('express').Router();
const c = require('../controllers/dashboardController');
const { requireAuth } = require('../middleware/auth');
router.use(requireAuth);
router.get('/stats', c.stats);
router.get('/recent-detections', c.recent);
router.get('/disease-distribution', c.distribution);
module.exports = router;
