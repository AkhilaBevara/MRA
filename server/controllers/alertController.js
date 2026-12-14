const SavedAlert = require('../models/SavedAlert');
const Notification = require('../models/Notification');

exports.listAlerts = async (req, res, next) => {
  try {
    const alerts = await SavedAlert.find({ user: req.user._id }).sort({ createdAt: -1 });
    res.json({ success: true, alerts });
  } catch (err) {
    next(err);
  }
};

exports.createAlert = async (req, res, next) => {
  try {
    const { topic, emailDigest } = req.body;
    if (!topic || !topic.trim()) {
      return res.status(400).json({ success: false, message: 'Topic is required' });
    }
    const alert = await SavedAlert.create({
      user: req.user._id,
      topic: topic.trim(),
      emailDigest: Boolean(emailDigest),
    });
    res.status(201).json({ success: true, alert });
  } catch (err) {
    next(err);
  }
};

exports.toggleAlert = async (req, res, next) => {
  try {
    const alert = await SavedAlert.findOne({ _id: req.params.id, user: req.user._id });
    if (!alert) return res.status(404).json({ success: false, message: 'Alert not found' });
    alert.active = !alert.active;
    await alert.save();
    res.json({ success: true, alert });
  } catch (err) {
    next(err);
  }
};

exports.deleteAlert = async (req, res, next) => {
  try {
    const alert = await SavedAlert.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!alert) return res.status(404).json({ success: false, message: 'Alert not found' });
    res.json({ success: true, message: 'Alert deleted' });
  } catch (err) {
    next(err);
  }
};

exports.listNotifications = async (req, res, next) => {
  try {
    const notifications = await Notification.find({ user: req.user._id })
      .sort({ createdAt: -1 })
      .limit(30);
    const unreadCount = await Notification.countDocuments({ user: req.user._id, read: false });
    res.json({ success: true, notifications, unreadCount });
  } catch (err) {
    next(err);
  }
};

exports.markRead = async (req, res, next) => {
  try {
    await Notification.updateMany(
      { user: req.user._id, ...(req.params.id !== 'all' ? { _id: req.params.id } : {}) },
      { read: true }
    );
    res.json({ success: true, message: 'Marked as read' });
  } catch (err) {
    next(err);
  }
};
