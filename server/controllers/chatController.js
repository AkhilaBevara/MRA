const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const { streamChat } = require('../services/claude');

exports.listConversations = async (req, res, next) => {
  try {
    const conversations = await Conversation.find({ user: req.user._id }).sort({ updatedAt: -1 });
    res.json({ success: true, conversations });
  } catch (err) {
    next(err);
  }
};

exports.createConversation = async (req, res, next) => {
  try {
    const { title, attachedContext } = req.body;
    const conversation = await Conversation.create({
      user: req.user._id,
      title: title || 'New Research Chat',
      attachedContext: attachedContext || undefined,
    });
    res.status(201).json({ success: true, conversation });
  } catch (err) {
    next(err);
  }
};

exports.renameConversation = async (req, res, next) => {
  try {
    const conversation = await Conversation.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      { title: req.body.title },
      { new: true }
    );
    if (!conversation) return res.status(404).json({ success: false, message: 'Chat not found' });
    res.json({ success: true, conversation });
  } catch (err) {
    next(err);
  }
};

exports.deleteConversation = async (req, res, next) => {
  try {
    const conversation = await Conversation.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!conversation) return res.status(404).json({ success: false, message: 'Chat not found' });
    await Message.deleteMany({ conversation: conversation._id });
    res.json({ success: true, message: 'Chat deleted' });
  } catch (err) {
    next(err);
  }
};

exports.getMessages = async (req, res, next) => {
  try {
    const conversation = await Conversation.findOne({ _id: req.params.id, user: req.user._id });
    if (!conversation) return res.status(404).json({ success: false, message: 'Chat not found' });
    const messages = await Message.find({ conversation: conversation._id }).sort({ createdAt: 1 });
    res.json({ success: true, conversation, messages });
  } catch (err) {
    next(err);
  }
};

exports.sendMessageStream = async (req, res, next) => {
  try {
    const { content } = req.body;
    if (!content || !content.trim()) {
      return res.status(400).json({ success: false, message: 'Message content is required' });
    }

    const conversation = await Conversation.findOne({ _id: req.params.id, user: req.user._id });
    if (!conversation) return res.status(404).json({ success: false, message: 'Chat not found' });

    await Message.create({ conversation: conversation._id, role: 'user', content: content.trim() });

    const history = await Message.find({ conversation: conversation._id })
      .sort({ createdAt: 1 })
      .limit(20)
      .lean();

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    await streamChat({
      messages: history,
      attachedContext: conversation.attachedContext,
      userId: req.user._id,
      onDelta: (chunk) => {
        res.write(`data: ${JSON.stringify({ type: 'delta', text: chunk })}\n\n`);
      },
      onDone: async (fullText) => {
        await Message.create({ conversation: conversation._id, role: 'assistant', content: fullText });
        conversation.updatedAt = new Date();
        await conversation.save();
        res.write(`data: ${JSON.stringify({ type: 'done' })}\n\n`);
        res.end();
      },
      onError: (err) => {
        res.write(`data: ${JSON.stringify({ type: 'error', message: err.message })}\n\n`);
        res.end();
      },
    });
  } catch (err) {
    next(err);
  }
};
