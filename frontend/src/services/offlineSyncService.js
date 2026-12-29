/**
 * Offline Emergency Mode & Synchronization Engine
 *
 * Implements browser-based offline resilience:
 * - Monitors network connectivity (navigator.onLine, window online/offline events)
 * - Persistent local queue in localStorage for SOS and incident distress dispatches
 * - Generates unique client queue IDs for idempotent server deduplication
 * - Automatic background synchronization when network connectivity restores
 * - Reactive listener pattern for UI status indicators: ONLINE | OFFLINE | SYNCING | SYNCED | PENDING
 */

import { createSosRequest, createIncident } from './api';

const QUEUE_STORAGE_KEY = 'disasterchain_offline_emergency_queue';
const SYNCED_LOG_KEY = 'disasterchain_synced_records_cache';

class OfflineSyncService {
  constructor() {
    this.isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
    this.status = this.isOnline ? 'ONLINE' : 'OFFLINE';
    this.subscribers = new Set();
    this.isSyncing = false;
    this.inFlightIds = new Set();

    // Load initial queue
    this.queue = this.loadQueue();
    if (this.queue.length > 0 && this.isOnline) {
      this.status = 'PENDING';
    }

    // Attach browser connectivity lifecycle listeners
    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => this.handleNetworkChange(true));
      window.addEventListener('offline', () => this.handleNetworkChange(false));
    }
  }

  loadQueue() {
    if (typeof localStorage === 'undefined') return [];
    try {
      const stored = localStorage.getItem(QUEUE_STORAGE_KEY);
      return stored ? JSON.parse(stored) : [];
    } catch (e) {
      console.warn('Failed to parse offline emergency queue from localStorage:', e);
      return [];
    }
  }

  saveQueue() {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(this.queue));
    } catch (e) {
      console.warn('Failed to persist offline queue to localStorage:', e);
    }
  }

  subscribe(callback) {
    this.subscribers.add(callback);
    // Initial emit
    callback(this.getState());
    return () => this.subscribers.delete(callback);
  }

  notify() {
    const state = this.getState();
    for (const sub of this.subscribers) {
      try {
        sub(state);
      } catch (err) {
        console.error('OfflineSync subscriber error:', err);
      }
    }
  }

  getState() {
    return {
      isOnline: this.isOnline,
      status: this.status, // 'ONLINE' | 'OFFLINE' | 'PENDING' | 'SYNCING' | 'SYNCED'
      pendingCount: this.queue.length,
      queue: [...this.queue],
    };
  }

  handleNetworkChange(isOnline) {
    this.isOnline = isOnline;

    if (!isOnline) {
      this.status = 'OFFLINE';
      this.notify();
    } else {
      if (this.queue.length > 0) {
        this.status = 'PENDING';
        this.notify();
        // EMERGENCY SAFETY RULE: Never auto-submit SOS requests upon reconnection.
        // Only automatically synchronize non-SOS incident/telemetry records.
        // Pending SOS requests require explicit confirmation from the user.
        const hasNonSos = this.queue.some((item) => item.type !== 'sos');
        if (hasNonSos) {
          setTimeout(() => this.syncPendingQueue(false), 1200);
        }
      } else {
        this.status = 'ONLINE';
        this.notify();
      }
    }
  }

  /**
   * Enqueues an emergency distress dispatch locally when connectivity is unavailable or impaired
   */
  enqueueEmergency(type, payload) {
    const queueId = `OFFLINE-${type.toUpperCase()}-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const queuedItem = {
      queueId,
      type, // 'sos' or 'incident'
      payload: {
        ...payload,
        requestId: queueId,
        clientRequestId: queueId,
      },
      retries: 0,
      timestamp: new Date().toISOString(),
      status: 'QUEUED',
      userConfirmed: false,
    };

    this.queue.push(queuedItem);
    this.saveQueue();

    this.status = this.isOnline ? 'PENDING' : 'OFFLINE';
    this.notify();

    return queuedItem;
  }

  /**
   * Synchronizes pending offline emergency records to the live backend.
   * @param {boolean} allowSos - If false, skips SOS items to prevent automatic replays.
   */
  async syncPendingQueue(allowSos = false) {
    if (this.isSyncing || this.queue.length === 0 || !this.isOnline) {
      return { success: true, count: 0 };
    }

    this.isSyncing = true;
    this.status = 'SYNCING';
    this.notify();

    const successfullySynced = [];
    const remainingQueue = [];

    for (const item of this.queue) {
      // EMERGENCY SAFETY RULE: Do NOT auto-replay SOS unless explicitly permitted by user
      if (item.type === 'sos' && !allowSos) {
        remainingQueue.push(item);
        continue;
      }

      // Skip already failed items during automatic background sweep; user can manually retry them
      if (item.status === 'FAILED' && !allowSos) {
        remainingQueue.push(item);
        continue;
      }

      try {
        let res = null;
        if (item.type === 'sos') {
          res = await createSosRequest(item.payload);
        } else if (item.type === 'incident') {
          res = await createIncident(item.payload);
        }

        if (res && (res.success || res.status === 200 || res.status === 201)) {
          successfullySynced.push({
            ...item,
            status: 'CONFIRMED_BACKEND',
            serverResult: res.data || res,
            syncedAt: new Date().toISOString(),
          });
        } else {
          item.retries = (item.retries || 0) + 1;
          item.status = 'FAILED';
          item.lastError = res?.message || 'Backend did not confirm request acceptance.';
          remainingQueue.push(item);
        }
      } catch (err) {
        const httpStatus = err.response?.status;
        const serverMsg = err.response?.data?.message || err.message || 'Network or server error';
        item.retries = (item.retries || 0) + 1;
        item.lastError = serverMsg;
        // 4xx rejection means payload cannot succeed without edit/attention
        item.status = httpStatus && httpStatus >= 400 && httpStatus < 500 ? 'FAILED' : 'QUEUED';
        remainingQueue.push(item);
      }
    }

    this.queue = remainingQueue;
    this.saveQueue();

    // Cache completed sync history in localStorage for user transparency
    if (successfullySynced.length > 0 && typeof localStorage !== 'undefined') {
      try {
        const existing = JSON.parse(localStorage.getItem(SYNCED_LOG_KEY) || '[]');
        localStorage.setItem(SYNCED_LOG_KEY, JSON.stringify([...successfullySynced, ...existing].slice(0, 20)));
      } catch (e) {
        // Ignore cache storage error
      }
    }

    this.isSyncing = false;
    this.status = this.queue.length === 0 ? 'SYNCED' : 'PENDING';
    this.notify();

    // Reset status back to ONLINE after showing SYNCED confirmation for 3 seconds
    if (this.status === 'SYNCED') {
      setTimeout(() => {
        if (this.status === 'SYNCED' && this.queue.length === 0 && this.isOnline) {
          this.status = 'ONLINE';
          this.notify();
        }
      }, 3500);
    }

    return {
      success: remainingQueue.length === 0,
      syncedCount: successfullySynced.length,
      remainingCount: remainingQueue.length,
    };
  }

  recordSyncedItem(entry) {
    if (typeof localStorage === 'undefined' || !entry) return;
    try {
      const existing = JSON.parse(localStorage.getItem(SYNCED_LOG_KEY) || '[]');
      localStorage.setItem(SYNCED_LOG_KEY, JSON.stringify([entry, ...existing].slice(0, 20)));
    } catch (e) {}
  }

  getSyncedHistory() {
    if (typeof localStorage === 'undefined') return [];
    try {
      return JSON.parse(localStorage.getItem(SYNCED_LOG_KEY) || '[]');
    } catch (e) {
      return [];
    }
  }

  /**
   * Explicit user confirmation to transmit a specific offline SOS or retry a failed queued item
   */
  async confirmAndSyncSos(queueId) {
    if (!this.isOnline) {
      return { success: false, message: 'Device is offline. Transmission requires network connectivity.' };
    }
    if (this.inFlightIds.has(queueId)) {
      return { success: false, message: 'Submission already in progress for this record.' };
    }
    const itemIndex = this.queue.findIndex((it) => it.queueId === queueId && it.type === 'sos');
    if (itemIndex === -1) {
      return { success: false, message: 'SOS record not found in local offline queue.' };
    }
    const item = this.queue[itemIndex];
    this.inFlightIds.add(queueId);
    item.status = 'SYNCING';
    this.notify();

    try {
      const res = await createSosRequest({
        ...item.payload,
        requestId: item.payload?.requestId || item.queueId,
        clientRequestId: item.payload?.clientRequestId || item.queueId,
      });
      if (res && (res.success || res.status === 200 || res.status === 201)) {
        const syncedEntry = {
          ...item,
          status: 'CONFIRMED_BACKEND',
          serverResult: res.data || res,
          syncedAt: new Date().toISOString(),
        };
        const currentIdx = this.queue.findIndex((it) => it.queueId === queueId);
        if (currentIdx !== -1) this.queue.splice(currentIdx, 1);
        this.saveQueue();
        this.recordSyncedItem(syncedEntry);
        this.status = this.queue.length === 0 ? 'ONLINE' : 'PENDING';
        this.notify();
        return { success: true, data: res.data || res };
      }
      item.status = 'FAILED';
      item.lastError = res?.message || 'Server did not acknowledge SOS dispatch.';
      this.saveQueue();
      this.notify();
      return { success: false, message: item.lastError };
    } catch (err) {
      item.retries = (item.retries || 0) + 1;
      item.status = 'FAILED';
      item.lastError = err.response?.data?.message || err.message || 'Network or server error';
      this.saveQueue();
      this.notify();
      return { success: false, message: item.lastError };
    } finally {
      this.inFlightIds.delete(queueId);
    }
  }

  async syncSingleItem(queueId) {
    const item = this.queue.find((it) => it.queueId === queueId);
    if (!item) return { success: false, message: 'Queued item not found.' };
    if (item.type === 'sos') return this.confirmAndSyncSos(queueId);
    if (!this.isOnline) return { success: false, message: 'Device is offline.' };
    if (this.inFlightIds.has(queueId)) return { success: false, message: 'Retry already in progress.' };

    this.inFlightIds.add(queueId);
    item.status = 'SYNCING';
    this.notify();
    try {
      const res = await createIncident(item.payload);
      if (res && (res.success || res.status === 200 || res.status === 201)) {
        this.queue = this.queue.filter((it) => it.queueId !== queueId);
        this.saveQueue();
        this.recordSyncedItem({
          ...item,
          status: 'CONFIRMED_BACKEND',
          serverResult: res.data || res,
          syncedAt: new Date().toISOString(),
        });
        this.status = this.queue.length === 0 ? 'ONLINE' : 'PENDING';
        this.notify();
        return { success: true, data: res.data || res };
      }
      item.status = 'FAILED';
      item.lastError = res?.message || 'Incident rejected by server.';
      this.saveQueue();
      this.notify();
      return { success: false, message: item.lastError };
    } catch (err) {
      item.retries = (item.retries || 0) + 1;
      item.status = 'FAILED';
      item.lastError = err.response?.data?.message || err.message;
      this.saveQueue();
      this.notify();
      return { success: false, message: item.lastError };
    } finally {
      this.inFlightIds.delete(queueId);
    }
  }

  removeQueueItem(queueId) {
    this.queue = this.queue.filter((it) => it.queueId !== queueId);
    this.saveQueue();
    this.status = this.queue.length === 0 ? (this.isOnline ? 'ONLINE' : 'OFFLINE') : 'PENDING';
    this.notify();
  }

  clearQueue() {
    this.queue = [];
    this.saveQueue();
    this.status = this.isOnline ? 'ONLINE' : 'OFFLINE';
    this.notify();
  }
}

const offlineSyncService = new OfflineSyncService();
export default offlineSyncService;
