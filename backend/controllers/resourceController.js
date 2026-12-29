const mongoose = require('mongoose');
const Resource = require('../models/Resource');
const memoryStore = require('../config/memoryStore');

const isDbConnected = () => mongoose.connection.readyState === 1;

const parseCoord = (val, min, max) => {
  if (val === undefined || val === null || val === '') return null;
  const num = Number(val);
  if (!Number.isFinite(num) || num < min || num > max) return null;
  return num;
};

const pickAllowedResourceFields = (body = {}) => {
  const out = {};
  if (typeof body.name === 'string' && body.name.trim()) out.name = body.name.trim().slice(0, 120);
  if (typeof body.type === 'string' && body.type.trim()) out.type = body.type.trim().slice(0, 80);
  if (typeof body.address === 'string') out.address = body.address.trim().slice(0, 240);
  if (typeof body.description === 'string') out.description = body.description.trim().slice(0, 800);
  if (typeof body.phone === 'string') out.phone = body.phone.trim().slice(0, 40);
  if (typeof body.status === 'string') out.status = body.status.trim().slice(0, 40);
  const lat = parseCoord(body.latitude, -90, 90);
  const lon = parseCoord(body.longitude, -180, 180);
  if (lat !== null) out.latitude = lat;
  if (lon !== null) out.longitude = lon;
  return out;
};

// @desc    Get all emergency resources
// @route   GET /api/resources
// @access  Public
exports.getResources = async (req, res) => {
  try {
    const { type } = req.query;

    if (isDbConnected()) {
      const query = {};
      if (type) query.type = type;
      const resources = await Resource.find(query).sort({ type: 1 });
      return res.json({ success: true, count: resources.length, data: resources });
    }

    let resources = memoryStore.resources;
    if (type) resources = resources.filter((r) => r.type === type);

    return res.json({ success: true, count: resources.length, data: resources });
  } catch (error) {
    return res.json({ success: true, count: memoryStore.resources.length, data: memoryStore.resources });
  }
};

// @desc    Create resource
exports.createResource = async (req, res) => {
  try {
    const safeFields = pickAllowedResourceFields(req.body);
    if (!safeFields.name || !safeFields.type) {
      return res.status(400).json({ success: false, message: 'Please provide resource name and type.' });
    }
    const resourceData = {
      ...safeFields,
      status: safeFields.status || 'Operational',
      latitude: safeFields.latitude ?? null,
      longitude: safeFields.longitude ?? null,
      updatedAt: new Date(),
    };
    if (isDbConnected()) {
      const resource = await Resource.create(resourceData);
      return res.status(201).json({ success: true, data: resource });
    }
    const memoryRes = { _id: `res-${Date.now()}`, ...resourceData };
    memoryStore.resources.unshift(memoryRes);
    return res.status(201).json({ success: true, data: memoryRes });
  } catch (error) {
    console.error('Create resource error:', error);
    res.status(500).json({ success: false, message: error.message || 'Error' });
  }
};

// @desc    Update resource
exports.updateResource = async (req, res) => {
  try {
    const safeUpdates = pickAllowedResourceFields(req.body);
    safeUpdates.updatedAt = new Date();
    if (isDbConnected() && mongoose.isValidObjectId(req.params.id)) {
      const resource = await Resource.findByIdAndUpdate(req.params.id, safeUpdates, { new: true });
      if (resource) return res.json({ success: true, data: resource });
    }
    const idx = memoryStore.resources.findIndex((r) => r._id === req.params.id);
    if (idx !== -1) {
      memoryStore.resources[idx] = { ...memoryStore.resources[idx], ...safeUpdates };
      return res.json({ success: true, data: memoryStore.resources[idx] });
    }
    res.status(404).json({ success: false, message: 'Not found' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error' });
  }
};

// @desc    Delete resource
exports.deleteResource = async (req, res) => {
  try {
    if (isDbConnected() && mongoose.isValidObjectId(req.params.id)) {
      const resource = await Resource.findByIdAndDelete(req.params.id);
      if (resource) return res.json({ success: true, message: 'Deleted' });
    }
    const idx = memoryStore.resources.findIndex((r) => r._id === req.params.id);
    if (idx !== -1) {
      memoryStore.resources.splice(idx, 1);
      return res.json({ success: true, message: 'Deleted' });
    }
    res.status(404).json({ success: false, message: 'Not found' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error' });
  }
};
