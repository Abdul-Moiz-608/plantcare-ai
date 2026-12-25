const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { ok } = require('../utils/response');
const { parsePagination, paginationMeta } = require('../utils/pagination');
const S = require('../utils/serializers');
const chatbot = require('../services/chatbot');
const { ChatSession, ChatMessage, DetectionHistory, Disease, Crop } = require('../models');

async function ownSession(req) {
  const session = await ChatSession.findByPk(req.params.id);
  if (!session) throw ApiError.notFound('Chat session not found');
  if (req.user.role !== 'admin' && session.userId !== req.user.id) throw ApiError.forbidden('You do not have access to this chat session.');
  return session;
}
exports.createSession = asyncHandler(async (req, res) => {
  let detectionId = req.body.detectionId || null;
  if (detectionId) {
    const detection = await DetectionHistory.findByPk(detectionId);
    if (!detection) throw ApiError.badRequest('detectionId does not reference an existing detection.', 'INVALID_DETECTION');
    if (req.user.role !== 'admin' && detection.userId !== req.user.id) throw ApiError.forbidden('You do not have access to that detection.');
  }
  const session = await ChatSession.create({ userId: req.user.id, detectionId, title: req.body.title || null });
  return ok(res, S.chatSession(session), 201);
});
exports.listSessions = asyncHandler(async (req, res) => {
  const p = parsePagination(req.query, { allowedSorts: ['createdAt', 'updatedAt'] });
  const where = req.user.role === 'admin' ? {} : { userId: req.user.id };
  const { rows, count } = await ChatSession.findAndCountAll({ where, limit: p.limit, offset: p.offset, order: [[p.sort, p.order]] });
  return ok(res, rows.map(S.chatSession), 200, paginationMeta(p, count));
});
exports.listMessages = asyncHandler(async (req, res) => {
  const session = await ownSession(req);
  const messages = await ChatMessage.findAll({ where: { sessionId: session.id }, order: [['createdAt', 'ASC'], ['id', 'ASC']] });
  return ok(res, messages.map(S.chatMessage));
});
exports.postMessage = asyncHandler(async (req, res) => {
  const session = await ownSession(req);
  const history = await ChatMessage.findAll({ where: { sessionId: session.id }, order: [['createdAt', 'DESC'], ['id', 'DESC']], limit: 10 });
  let detectionContext = null;
  if (session.detectionId) {
    const d = await DetectionHistory.findByPk(session.detectionId, { include: [
      { model: Disease, as: 'disease', attributes: ['id', 'name'] },
      { model: Crop, as: 'crop', attributes: ['id', 'name'] }] });
    if (d) detectionContext = { diseaseName: d.disease ? d.disease.name : null, cropName: d.crop ? d.crop.name : null, confidence: d.confidence, status: d.status };
  }
  const userMessage = await ChatMessage.create({ sessionId: session.id, role: 'user', message: req.body.message.trim(), sourceType: 'system' });
  const answer = await chatbot.answerQuestion({ message: req.body.message.trim(), history: history.reverse(), detectionContext });
  const assistantMessage = await ChatMessage.create({ sessionId: session.id, role: 'assistant', message: answer.message, sourceType: answer.sourceType });
  if (!session.title) await session.update({ title: req.body.message.trim().slice(0, 80) });
  else await session.update({ title: session.title }); // touch updatedAt
  return ok(res, { session: S.chatSession(session), userMessage: S.chatMessage(userMessage), assistantMessage: S.chatMessage(assistantMessage) }, 201);
});
exports.deleteSession = asyncHandler(async (req, res) => {
  const session = await ownSession(req);
  await session.destroy();
  return ok(res, { deleted: true });
});
