const mongoose = require('mongoose');
const SosRequest = require('../models/SosRequest');
const User = require('../models/User');
const { sendSosNotificationEmail } = require('../services/emailService');
const memoryStore = require('../config/memoryStore');

const isDbConnected = () => mongoose.connection.readyState === 1;

const ALLOWED_SEVERITIES = ['Critical', 'High', 'Medium', 'Low'];

const normalizeSeverity = (val) => {
  if (!val || typeof val !== 'string') return 'High';
  const found = ALLOWED_SEVERITIES.find((s) => s.toLowerCase() === val.trim().toLowerCase());
  return found || 'High';
};

const parseCoord = (val, min, max) => {
  if (val === undefined || val === null || val === '') return null;
  const num = Number(val);
  if (!Number.isFinite(num) || num < min || num > max) return null;
  return num;
};

const maskContactValue = (val) => {
  if (!val || typeof val !== 'string') return 'Protected';
  const trimmed = val.trim();
  if (trimmed.length <= 4) return '****';
  return `${'*'.repeat(Math.min(8, trimmed.length - 4))}${trimmed.slice(-4)}`;
};

const sanitizeSosForViewer = (doc, viewer) => {
  const obj = typeof doc?.toObject === 'function' ? doc.toObject() : { ...doc };
  const role = viewer?.role;
  const isStaff = role === 'admin' || role === 'responder';
  const isOwner =
    viewer &&
    obj.reportedBy &&
    String(obj.reportedBy) === String(viewer._id || viewer.id);
  if (!isStaff && !isOwner) {
    obj.contact = maskContactValue(obj.contact);
  }
  return obj;
};

// @desc    Get all SOS requests
// @route   GET /api/sos
// @access  Public
exports.getSosRequests = async (req, res) => {
  try {
    const { status, severity } = req.query;

    if (isDbConnected()) {
      const query = {};
      if (status) query.status = status;
      if (severity) query.severity = severity;
      const sosRequests = await SosRequest.find(query).sort({ createdAt: -1 });
      const sanitized = sosRequests.map((s) => sanitizeSosForViewer(s, req.user));
      return res.json({
        success: true,
        count: sanitized.length,
        data: sanitized,
      });
    }

    let sosRequests = memoryStore.sosRequests;
    if (status) sosRequests = sosRequests.filter((s) => s.status === status);
    if (severity) sosRequests = sosRequests.filter((s) => s.severity === severity);
    const sanitizedMem = sosRequests.map((s) => sanitizeSosForViewer(s, req.user));

    return res.json({
      success: true,
      count: sanitizedMem.length,
      data: sanitizedMem,
    });
  } catch (error) {
    const sanitizedMem = memoryStore.sosRequests.map((s) => sanitizeSosForViewer(s, req.user));
    return res.json({
      success: true,
      count: sanitizedMem.length,
      data: sanitizedMem,
    });
  }
};

// @desc    Get single SOS request by ID
// @route   GET /api/sos/:id
// @access  Public
exports.getSosRequestById = async (req, res) => {
  try {
    if (isDbConnected()) {
      const sos = await SosRequest.findOne({
        $or: [{ requestId: req.params.id }, { _id: mongoose.isValidObjectId(req.params.id) ? req.params.id : null }],
      });
      if (sos) return res.json({ success: true, data: sanitizeSosForViewer(sos, req.user) });
    }

    const sos = memoryStore.sosRequests.find(
      (s) => s.requestId === req.params.id || s._id === req.params.id
    );

    if (!sos) {
      return res.status(404).json({ success: false, message: 'SOS request not found' });
    }

    return res.json({ success: true, data: sanitizeSosForViewer(sos, req.user) });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error fetching SOS request' });
  }
};

// @desc    Create new SOS request
// @route   POST /api/sos
// @access  Public
exports.createSosRequest = async (req, res) => {
  try {
    const {
      name,
      emergencyType,
      description,
      location,
      latitude,
      longitude,
      peopleAffected,
      severity,
      contact,
      requestId,
      clientRequestId,
    } = req.body;

    const cleanName = typeof name === 'string' ? name.trim().slice(0, 80) : '';
    const cleanType = typeof emergencyType === 'string' ? emergencyType.trim().slice(0, 80) : '';
    const cleanDesc = typeof description === 'string' ? description.trim().slice(0, 1200) : '';
    const cleanLocation = typeof location === 'string' ? location.trim().slice(0, 200) : '';
    const cleanContact = typeof contact === 'string' ? contact.trim().slice(0, 40) : '';

    if (!cleanName || !cleanType || !cleanDesc || !cleanLocation || !cleanContact) {
      return res.status(400).json({
        success: false,
        message: 'Please provide name, emergency type, description, location, and contact number',
      });
    }

    const dedupeId = requestId || clientRequestId;
    const validLat = parseCoord(latitude, -90, 90);
    const validLon = parseCoord(longitude, -180, 180);
    const cleanPeople = Math.max(1, Math.min(10000, parseInt(peopleAffected, 10) || 1));
    const cleanSeverity = normalizeSeverity(severity);
    const reportedBy = req.user ? (req.user._id || req.user.id) : undefined;

    if (isDbConnected()) {
      if (dedupeId) {
        const existing = await SosRequest.findOne({ requestId: dedupeId });
        if (existing) {
          return res.status(200).json({
            success: true,
            message: 'Existing SOS request acknowledged (deduplicated)',
            deduplicated: true,
            data: existing,
          });
        }
      }

      const sosData = {
        name: cleanName,
        emergencyType: cleanType,
        description: cleanDesc,
        location: cleanLocation,
        latitude: validLat,
        longitude: validLon,
        peopleAffected: cleanPeople,
        severity: cleanSeverity,
        contact: cleanContact,
        status: 'Pending',
      };
      if (reportedBy) sosData.reportedBy = reportedBy;
      if (dedupeId) sosData.requestId = dedupeId;

      const sos = await SosRequest.create(sosData);

      // Internal coordinator email notice only (non-blocking)
      if (['Critical', 'High'].includes(sos.severity)) {
        User.find({ role: { $in: ['responder', 'admin'] } })
          .limit(10)
          .then((responders) => {
            responders.forEach((r) => {
              sendSosNotificationEmail({ recipient: r.email, sosRequest: sos, user: r })
                .catch((e) => console.error('SOS notification notice:', e.message));
            });
          })
          .catch((err) => console.error('SOS responder query notice:', err.message));
      }

      return res.status(201).json({
        success: true,
        message: 'Emergency SOS request saved to DisasterChain database (pending coordinator review)',
        data: sos,
      });
    }

    // In-memory fallback
    const memoryRequestId = dedupeId || `SOS-${Math.floor(1000 + Math.random() * 9000)}`;
    if (dedupeId) {
      const existingMem = memoryStore.sosRequests.find((s) => s.requestId === dedupeId);
      if (existingMem) {
        return res.status(200).json({
          success: true,
          message: 'Existing SOS request acknowledged (deduplicated)',
          deduplicated: true,
          data: existingMem,
        });
      }
    }

    const sosData = {
      _id: `sos-${Date.now()}`,
      requestId: memoryRequestId,
      name: cleanName,
      emergencyType: cleanType,
      description: cleanDesc,
      location: cleanLocation,
      latitude: validLat,
      longitude: validLon,
      peopleAffected: cleanPeople,
      severity: cleanSeverity,
      contact: cleanContact,
      reportedBy: reportedBy || null,
      status: 'Pending',
      createdAt: new Date(),
    };

    memoryStore.sosRequests.unshift(sosData);
    return res.status(201).json({
      success: true,
      message: 'Emergency SOS request saved to DisasterChain triage queue (In-Memory)',
      data: sosData,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Server error creating SOS request' });
  }
};

// @desc    Update SOS request status (Admin & Responder)
// @route   PUT /api/sos/:id/status
// @access  Private / Admin / Responder
exports.updateSosStatus = async (req, res) => {
  try {
    const { status } = req.body;
    const allowed = ['Pending', 'Assigned', 'In Progress', 'Resolved', 'Cancelled'];

    if (!allowed.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status' });
    }

    if (isDbConnected()) {
      const query = mongoose.isValidObjectId(req.params.id)
        ? { $or: [{ _id: req.params.id }, { requestId: req.params.id }] }
        : { requestId: req.params.id };

      const sos = await SosRequest.findOneAndUpdate(query, { status }, { new: true });
      if (!sos) {
        return res.status(404).json({ success: false, message: 'SOS request not found' });
      }
      return res.json({ success: true, message: `Status updated to ${status}`, data: sos });
    }

    const idx = memoryStore.sosRequests.findIndex((s) => s._id === req.params.id || s.requestId === req.params.id);
    if (idx !== -1) {
      memoryStore.sosRequests[idx].status = status;
      return res.json({
        success: true,
        message: `Status updated to ${status} (In-Memory)`,
        data: memoryStore.sosRequests[idx],
      });
    }

    res.status(404).json({ success: false, message: 'SOS request not found' });
  } catch (error) {
    console.error('Update SOS error:', error);
    res.status(500).json({ success: false, message: error.message || 'Server error updating SOS status' });
  }
};
