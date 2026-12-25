const { body, param, query } = require('express-validator');
const { validatePassword } = require('../utils/password');
const passwordRule = (field) => body(field).custom((v) => {
  const { valid, errors } = validatePassword(v);
  if (!valid) throw new Error(errors.join(' '));
  return true;
});
const idParam = [param('id').isInt({ min: 1 }).withMessage('id must be a positive integer').toInt()];
const paginationQuery = [
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  query('search').optional().isString().trim().isLength({ max: 200 }),
  query('sort').optional().isString().trim().isLength({ max: 50 }),
  query('order').optional().isIn(['asc', 'desc', 'ASC', 'DESC']),
];
module.exports = {
  idParam, paginationQuery,
  register: [body('name').isString().trim().isLength({ min: 2, max: 100 }).withMessage('Name is required (2-100 chars).'),
    body('email').isEmail().withMessage('A valid email is required.').normalizeEmail(), passwordRule('password')],
  login: [body('email').isEmail().withMessage('A valid email is required.').normalizeEmail(),
    body('password').isString().notEmpty().withMessage('Password is required.')],
  profile: [body('name').isString().trim().isLength({ min: 2, max: 100 }),
    body('email').isEmail().normalizeEmail()],
  changePassword: [body('currentPassword').isString().notEmpty(), passwordRule('newPassword')],
  crop: [body('name').isString().trim().isLength({ min: 1, max: 100 }),
    body('scientificName').optional({ nullable: true }).isString().trim().isLength({ max: 150 }),
    body('description').optional({ nullable: true }).isString().trim().isLength({ max: 5000 }),
    body('image').optional({ nullable: true }).isString().trim().isLength({ max: 500 })],
  disease: [body('cropId').isInt({ min: 1 }).toInt(), body('name').isString().trim().isLength({ min: 1, max: 150 }),
    body('modelLabel').isString().trim().isLength({ min: 1, max: 200 }),
    body('scientificName').optional({ nullable: true }).isString().trim().isLength({ max: 200 }),
    body('description').optional({ nullable: true }).isString().isLength({ max: 10000 }),
    body('causes').optional({ nullable: true }).isString().isLength({ max: 10000 }),
    body('severity').optional().isIn(['low', 'moderate', 'high', 'none']),
    body('isHealthy').optional().isBoolean().toBoolean(),
    body('symptoms').optional().isArray(),
    body('symptoms.*.symptom').optional().isString().trim().isLength({ min: 1, max: 300 }),
    body('treatments').optional().isArray(),
    body('treatments.*.treatmentType').optional().isString().trim().isLength({ min: 1, max: 50 }),
    body('treatments.*.description').optional().isString().trim().isLength({ min: 1, max: 10000 })],
  reportCreate: [body('description').isString().trim().isLength({ min: 1, max: 5000 }).withMessage('Description is required.'),
    body('cropId').optional({ nullable: true }).isInt({ min: 1 }).toInt()],
  reportUpdate: [body('description').optional().isString().trim().isLength({ min: 1, max: 5000 }),
    body('cropId').optional({ nullable: true }).isInt({ min: 1 }).toInt(),
    body('status').optional().isIn(['open', 'reviewing', 'resolved', 'closed'])],
  chatSession: [body('title').optional({ nullable: true }).isString().trim().isLength({ max: 200 }),
    body('detectionId').optional({ nullable: true }).isInt({ min: 1 }).toInt()],
  chatMessage: [body('message').isString().trim().isLength({ min: 1, max: 4000 }).withMessage('Message is required.')],
  feedback: [body('rating').isInt({ min: 1, max: 5 }).withMessage('Rating must be 1-5.').toInt(),
    body('detectionId').optional({ nullable: true }).isInt({ min: 1 }).toInt(),
    body('comment').optional({ nullable: true }).isString().trim().isLength({ max: 2000 })],
  adminUserPatch: [body('name').optional().isString().trim().isLength({ min: 2, max: 100 }),
    body('role').optional().isIn(['farmer', 'admin'])],
};
