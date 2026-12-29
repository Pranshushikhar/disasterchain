const mongoose = require('mongoose');
const Shelter = require('../models/Shelter');
const memoryStore = require('../config/memoryStore');

const isDbConnected = () => mongoose.connection.readyState === 1;

const parseCoord = (val, min, max) => {
  if (val === undefined || val === null || val === '') return null;
  const num = Number(val);
  if (!Number.isFinite(num) || num < min || num > max) return null;
  return num;
};

const pickAllowedShelterFields = (body = {}) => {
  const out = {};
  if (typeof body.name === 'string' && body.name.trim()) out.name = body.name.trim().slice(0, 120);
  if (typeof body.address === 'string' && body.address.trim()) out.address = body.address.trim().slice(0, 240);
  if (body.capacity !== undefined && Number.isFinite(Number(body.capacity)) && Number(body.capacity) > 0) {
    out.capacity = Math.round(Number(body.capacity));
  }
  if (body.occupancy !== undefined && Number.isFinite(Number(body.occupancy)) && Number(body.occupancy) >= 0) {
    out.occupancy = Math.round(Number(body.occupancy));
  }
  if (typeof body.status === 'string') out.status = body.status.trim().slice(0, 40);
  if (typeof body.phone === 'string') out.phone = body.phone.trim().slice(0, 40);
  if (Array.isArray(body.facilities)) out.facilities = body.facilities.slice(0, 20).map((f) => String(f).trim());
  const lat = parseCoord(body.latitude, -90, 90);
  const lon = parseCoord(body.longitude, -180, 180);
  if (lat !== null) out.latitude = lat;
  if (lon !== null) out.longitude = lon;
  return out;
};

// @desc    Get all shelters
// @route   GET /api/shelters
// @access  Public
exports.getShelters = async (req, res) => {
  try {
    const { status } = req.query;
    if (isDbConnected()) {
      const query = {};
      if (status) query.status = status;
      const shelters = await Shelter.find(query).sort({ capacity: -1 });
      return res.json({
        success: true,
        count: shelters.length,
        data: shelters,
      });
    }

    let shelters = memoryStore.shelters;
    if (status) shelters = shelters.filter((s) => s.status === status);
    return res.json({
      success: true,
      count: shelters.length,
      data: shelters,
    });
  } catch (error) {
    return res.json({
      success: true,
      count: memoryStore.shelters.length,
      data: memoryStore.shelters,
    });
  }
};

// @desc    Create new shelter (Admin only)
// @route   POST /api/shelters
// @access  Private / Admin
exports.createShelter = async (req, res) => {
  try {
    const { name, address, latitude, longitude, capacity, occupancy, facilities, status, phone } = req.body;

    if (!name || typeof name !== 'string' || name.trim().length < 3) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid shelter name (at least 3 characters).',
      });
    }

    const trimmedName = name.trim();
    const lowerName = trimmedName.toLowerCase();
    if (lowerName.startsWith('shelter by ') || lowerName === 'test shelter' || lowerName === 'new shelter') {
      return res.status(400).json({
        success: false,
        message: 'Please provide a specific shelter facility name instead of an automated placeholder.',
      });
    }

    if (!address || capacity === undefined || !phone) {
      return res.status(400).json({
        success: false,
        message: 'Please provide shelter address, capacity, and contact phone.',
      });
    }

    const validLat = parseCoord(latitude, -90, 90);
    const validLon = parseCoord(longitude, -180, 180);
    const numericCapacity = Number(capacity);
    if (!Number.isFinite(numericCapacity) || numericCapacity <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Capacity must be a positive integer greater than 0.',
      });
    }

    const shelterData = {
      name: trimmedName,
      address: String(address).trim().slice(0, 240),
      latitude: validLat,
      longitude: validLon,
      capacity: Math.round(numericCapacity),
      occupancy: Math.max(0, Number(occupancy) || 0),
      facilities: Array.isArray(facilities) && facilities.length > 0
        ? facilities.slice(0, 20).map((f) => String(f).trim())
        : ['Food', 'Drinking Water', 'Medical Support'],
      status: status || 'Open',
      phone: String(phone).trim().slice(0, 40),
      updatedAt: new Date(),
    };

    if (isDbConnected()) {
      const shelter = await Shelter.create(shelterData);
      return res.status(201).json({
        success: true,
        message: 'Shelter created successfully',
        data: shelter,
      });
    }

    const memoryShelter = { _id: `sh-${Date.now()}`, ...shelterData };
    memoryStore.shelters.unshift(memoryShelter);
    return res.status(201).json({
      success: true,
      message: 'Shelter created successfully (In-Memory)',
      data: memoryShelter,
    });
  } catch (error) {
    console.error('Create shelter error:', error);
    res.status(500).json({ success: false, message: error.message || 'Server error creating shelter' });
  }
};

// @desc    Update shelter (Admin only)
// @route   PUT /api/shelters/:id
// @access  Private / Admin
exports.updateShelter = async (req, res) => {
  try {
    const safeUpdates = pickAllowedShelterFields(req.body);
    safeUpdates.updatedAt = new Date();
    if (isDbConnected() && mongoose.isValidObjectId(req.params.id)) {
      const shelter = await Shelter.findByIdAndUpdate(req.params.id, safeUpdates, {
        new: true,
        runValidators: true,
      });

      if (!shelter) {
        return res.status(404).json({ success: false, message: 'Shelter not found' });
      }

      return res.json({
        success: true,
        message: 'Shelter updated successfully',
        data: shelter,
      });
    }

    const idx = memoryStore.shelters.findIndex((s) => s._id === req.params.id);
    if (idx !== -1) {
      memoryStore.shelters[idx] = { ...memoryStore.shelters[idx], ...safeUpdates };
      return res.json({
        success: true,
        message: 'Shelter updated successfully (In-Memory)',
        data: memoryStore.shelters[idx],
      });
    }

    res.status(404).json({ success: false, message: 'Shelter not found' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error updating shelter' });
  }
};

// @desc    Delete shelter (Admin only)
// @route   DELETE /api/shelters/:id
// @access  Private / Admin
exports.deleteShelter = async (req, res) => {
  try {
    if (isDbConnected() && mongoose.isValidObjectId(req.params.id)) {
      const shelter = await Shelter.findByIdAndDelete(req.params.id);
      if (!shelter) {
        return res.status(404).json({ success: false, message: 'Shelter not found' });
      }
      return res.json({ success: true, message: 'Shelter removed successfully' });
    }

    const idx = memoryStore.shelters.findIndex((s) => s._id === req.params.id);
    if (idx !== -1) {
      memoryStore.shelters.splice(idx, 1);
      return res.json({ success: true, message: 'Shelter removed successfully (In-Memory)' });
    }

    res.status(404).json({ success: false, message: 'Shelter not found' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error deleting shelter' });
  }
};
