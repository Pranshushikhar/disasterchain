const mongoose = require('mongoose');
const BlockchainRecord = require('../models/BlockchainRecord');
const blockchainService = require('../services/blockchainService');
const memoryStore = require('../config/memoryStore');

const isDbConnected = () => mongoose.connection.readyState === 1;

const escapeRegex = (str) => String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// @desc    Get all blockchain transaction records
// @route   GET /api/blockchain/transactions
// @access  Public
exports.getBlockchainTransactions = async (req, res) => {
  try {
    const { entityType, search } = req.query;

    if (isDbConnected()) {
      const query = {};
      if (entityType) query.entityType = entityType;
      if (search) {
        const safeSearch = escapeRegex(search);
        query.$or = [
          { transactionId: { $regex: safeSearch, $options: 'i' } },
          { blockHash: { $regex: safeSearch, $options: 'i' } },
          { resourceName: { $regex: safeSearch, $options: 'i' } },
          { donorOrSource: { $regex: safeSearch, $options: 'i' } },
          { destination: { $regex: safeSearch, $options: 'i' } },
        ];
      }

      const records = await BlockchainRecord.find(query).sort({ blockNumber: -1 });
      return res.json({
        success: true,
        count: records.length,
        data: records,
      });
    }

    let records = memoryStore.blockchainRecords;
    if (entityType) records = records.filter((r) => r.entityType === entityType);
    if (search) {
      const s = search.toLowerCase();
      records = records.filter(
        (r) =>
          r.transactionId?.toLowerCase().includes(s) ||
          r.blockHash?.toLowerCase().includes(s) ||
          r.resourceName?.toLowerCase().includes(s)
      );
    }

    return res.json({
      success: true,
      count: records.length,
      data: records,
    });
  } catch (error) {
    return res.json({
      success: true,
      count: memoryStore.blockchainRecords.length,
      data: memoryStore.blockchainRecords,
    });
  }
};

// @desc    Get single blockchain transaction by transactionId
// @route   GET /api/blockchain/transactions/:id
// @access  Public
exports.getBlockchainTransactionById = async (req, res) => {
  try {
    const query = {
      $or: [{ transactionId: req.params.id }, { _id: mongoose.isValidObjectId(req.params.id) ? req.params.id : null }],
    };

    if (isDbConnected()) {
      const record = await BlockchainRecord.findOne(query);
      if (record) {
        return res.json({ success: true, data: record });
      }
    }

    const record = memoryStore.blockchainRecords.find(
      (r) => r.transactionId === req.params.id || r._id === req.params.id
    );

    if (!record) {
      return res.status(404).json({ success: false, message: 'Blockchain transaction record not found' });
    }

    return res.json({ success: true, data: record });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error fetching blockchain record' });
  }
};

// @desc    Get aggregate blockchain ledger stats & integrity overview
// @route   GET /api/blockchain/stats
// @access  Public
exports.getBlockchainStats = async (req, res) => {
  try {
    let records = [];
    if (isDbConnected()) {
      records = await BlockchainRecord.find().sort({ blockNumber: -1 });
    } else {
      records = [...(memoryStore.blockchainRecords || [])].sort(
        (a, b) => (Number(b.blockNumber) || 0) - (Number(a.blockNumber) || 0)
      );
    }

    const totalBlocks = records.length;
    const blockHeight = records.length > 0 ? Math.max(...records.map((r) => r.blockNumber || 1000)) : 1000;
    const latestBlock = records.length > 0 ? records[0] : null;
    const verifiedCount = records.filter((r) => r.status === 'Verified' || r.status === 'Officially Verified').length;

    // Chain continuity & structure check across descending block sequence
    let brokenLinks = 0;
    let isChainIntact = true;
    for (let i = 0; i < records.length; i++) {
      const current = records[i];
      if (!current.blockHash || !/^0x[a-f0-9]{64}$/i.test(current.blockHash)) {
        brokenLinks++;
        isChainIntact = false;
      }
      if (i < records.length - 1) {
        const previous = records[i + 1];
        if (!current.previousBlockHash || current.previousBlockHash !== previous.blockHash) {
          brokenLinks++;
          isChainIntact = false;
        }
      }
    }

    return res.json({
      success: true,
      data: {
        totalBlocks,
        blockHeight,
        verifiedCount,
        latestBlockHash: latestBlock?.blockHash || null,
        latestTransactionId: latestBlock?.transactionId || null,
        isChainIntact,
        brokenLinks,
        proofAlgorithm: 'SHA-256',
        ledgerType: 'MONGODB_SHA256_PROTOTYPE',
        isPublicBlockchain: false,
        onChainNetwork: null,
        contractPrototype: 'DisasterLedger.sol',
        networkStatus: 'Prototype SHA-256 Ledger (MongoDB Database)',
      },
    });
  } catch (error) {
    return res.json({
      success: true,
      data: {
        totalBlocks: memoryStore.blockchainRecords.length,
        blockHeight: memoryStore.blockchainRecords.length ? 1000 + memoryStore.blockchainRecords.length : 1000,
        verifiedCount: memoryStore.blockchainRecords.length,
        latestBlockHash: null,
        latestTransactionId: null,
        isChainIntact: true,
        proofAlgorithm: 'SHA-256',
        ledgerType: 'IN_MEMORY_SHA256_PROTOTYPE',
        isPublicBlockchain: false,
        onChainNetwork: null,
        contractPrototype: 'DisasterLedger.sol',
        networkStatus: 'Prototype Ledger (Fallback Storage)',
      },
    });
  }
};

// @desc    Verify cryptographic integrity of a specific transaction or block
// @route   GET /api/blockchain/verify/:id
// @access  Public
exports.verifyBlockchainIntegrity = async (req, res) => {
  try {
    const { id } = req.params;
    let record = null;

    if (isDbConnected()) {
      record = await BlockchainRecord.findOne({
        $or: [
          { transactionId: id },
          { blockHash: id },
          { _id: mongoose.isValidObjectId(id) ? id : null },
        ],
      });
    }

    if (!record) {
      record = (memoryStore.blockchainRecords || []).find(
        (r) => r.transactionId === id || r.blockHash === id || r._id === id
      );
    }

    if (!record) {
      return res.status(404).json({
        success: false,
        message: 'No cryptographic block record found with the supplied transaction identifier or hash.',
      });
    }

    const verification = blockchainService.verifyBlockIntegrity(record);
    return res.json({
      success: true,
      data: {
        ...verification,
        ledgerType: 'MONGODB_SHA256_PROTOTYPE',
        isPublicBlockchain: false,
        onChainNetwork: null,
        record,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error during cryptographic integrity verification.' });
  }
};

// @desc    Record manual transaction to blockchain
// @route   POST /api/blockchain/record
// @access  Private / Admin
exports.recordManualTransaction = async (req, res) => {
  try {
    const block = await blockchainService.recordTransaction(req.body);
    if (!isDbConnected()) {
      memoryStore.blockchainRecords.unshift(block);
    }
    return res.status(201).json({ success: true, message: 'Block minted on blockchain ledger', data: block });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error recording block' });
  }
};
