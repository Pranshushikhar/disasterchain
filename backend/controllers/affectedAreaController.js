const mongoose = require('mongoose');
const AffectedArea = require('../models/AffectedArea');
const memoryStore = require('../config/memoryStore');

const isDbConnected = () => mongoose.connection.readyState === 1;

const parseCoord = (val, min, max) => {
  if (val === undefined || val === null || val === '') return null;
  const num = Number(val);
  if (!Number.isFinite(num) || num < min || num > max) return null;
  return num;
};

const pickAllowedAreaFields = (body = {}) => {
  const out = {};
  if (typeof body.name === 'string' && body.name.trim()) out.name = body.name.trim().slice(0, 120);
  if (typeof body.disasterType === 'string') out.disasterType = body.disasterType.trim().slice(0, 80);
  if (typeof body.severity === 'string') out.severity = body.severity.trim().slice(0, 40);
  if (typeof body.description === 'string') out.description = body.description.trim().slice(0, 1000);
  if (typeof body.status === 'string') out.status = body.status.trim().slice(0, 40);
  if (body.affectedPeople !== undefined && Number.isFinite(Number(body.affectedPeople))) {
    out.affectedPeople = Math.max(0, Math.round(Number(body.affectedPeople)));
  }
  if (body.activeSOS !== undefined && Number.isFinite(Number(body.activeSOS))) {
    out.activeSOS = Math.max(0, Math.round(Number(body.activeSOS)));
  }
  const lat = parseCoord(body.latitude, -90, 90);
  const lon = parseCoord(body.longitude, -180, 180);
  if (lat !== null) out.latitude = lat;
  if (lon !== null) out.longitude = lon;
  return out;
};

// @desc    Get all affected areas
// @route   GET /api/affected-areas
// @access  Public
exports.getAffectedAreas = async (req, res) => {
  try {
    const { severity } = req.query;

    if (isDbConnected()) {
      const query = {};
      if (severity) query.severity = severity;
      const areas = await AffectedArea.find(query).sort({ severity: 1 });
      return res.json({
        success: true,
        count: areas.length,
        data: areas,
      });
    }

    let areas = memoryStore.affectedAreas;
    if (severity) areas = areas.filter((a) => a.severity === severity);

    return res.json({
      success: true,
      count: areas.length,
      data: areas,
    });
  } catch (error) {
    return res.json({
      success: true,
      count: memoryStore.affectedAreas.length,
      data: memoryStore.affectedAreas,
    });
  }
};

// @desc    Create new affected area (Admin only)
// @route   POST /api/affected-areas
// @access  Private / Admin
exports.createAffectedArea = async (req, res) => {
  try {
    const { name, disasterType, severity, description, affectedPeople, activeSOS, latitude, longitude, status } = req.body;

    if (!name || !disasterType || !severity) {
      return res.status(400).json({ success: false, message: 'Please provide name, disaster type, and severity' });
    }

    const areaData = {
      name: String(name).trim().slice(0, 120),
      disasterType: String(disasterType).trim().slice(0, 80),
      severity: String(severity).trim().slice(0, 40),
      description: typeof description === 'string' ? description.trim().slice(0, 1000) : '',
      affectedPeople: Math.max(0, Number(affectedPeople) || 0),
      activeSOS: Math.max(0, Number(activeSOS) || 0),
      latitude: parseCoord(latitude, -90, 90),
      longitude: parseCoord(longitude, -180, 180),
      status: status || 'Active',
      updatedAt: new Date(),
    };

    if (isDbConnected()) {
      const area = await AffectedArea.create(areaData);
      return res.status(201).json({ success: true, message: 'Affected area created', data: area });
    }

    const memoryArea = { _id: `area-${Date.now()}`, ...areaData };
    memoryStore.affectedAreas.unshift(memoryArea);
    return res.status(201).json({ success: true, message: 'Affected area created (In-Memory)', data: memoryArea });
  } catch (error) {
    console.error('Create affected area error:', error);
    res.status(500).json({ success: false, message: error.message || 'Server error creating affected area' });
  }
};

// @desc    Update affected area (Admin only)
// @route   PUT /api/affected-areas/:id
// @access  Private / Admin
exports.updateAffectedArea = async (req, res) => {
  try {
    const safeUpdates = pickAllowedAreaFields(req.body);
    safeUpdates.updatedAt = new Date();
    if (isDbConnected()) {
      if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ success: false, message: 'Invalid affected area ID' });
      }
      const area = await AffectedArea.findByIdAndUpdate(req.params.id, safeUpdates, { new: true });
      if (!area) return res.status(404).json({ success: false, message: 'Affected area not found' });
      return res.json({ success: true, message: 'Updated', data: area });
    }
    const idx = memoryStore.affectedAreas.findIndex((a) => a._id === req.params.id);
    if (idx !== -1) {
      memoryStore.affectedAreas[idx] = { ...memoryStore.affectedAreas[idx], ...safeUpdates };
      return res.json({ success: true, message: 'Updated (In-Memory)', data: memoryStore.affectedAreas[idx] });
    }
    res.status(404).json({ success: false, message: 'Not found' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error' });
  }
};

// @desc    Delete affected area (Admin only)
// @route   DELETE /api/affected-areas/:id
// @access  Private / Admin
exports.deleteAffectedArea = async (req, res) => {
  try {
    if (isDbConnected()) {
      const area = await AffectedArea.findByIdAndDelete(req.params.id);
      if (!area) return res.status(404).json({ success: false, message: 'Not found' });
      return res.json({ success: true, message: 'Deleted' });
    }
    memoryStore.affectedAreas = memoryStore.affectedAreas.filter((a) => a._id !== req.params.id);
    res.json({ success: true, message: 'Deleted (In-Memory)' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error' });
  }
};
