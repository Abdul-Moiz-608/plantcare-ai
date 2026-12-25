const router = require('express').Router();
const c = require('../controllers/feedbackController');
const v = require('../validators');
const validate = require('../middleware/validate');
const { requireAuth } = require('../middleware/auth');
router.use(requireAuth);
router.post('/', v.feedback, validate, c.create);
router.get('/', v.paginationQuery, validate, c.list);
module.exports = router;
