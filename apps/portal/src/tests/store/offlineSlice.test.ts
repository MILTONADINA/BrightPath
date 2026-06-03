/**
 * Tests for offlineSlice Redux slice
 */
import { describe, it, expect } from 'vitest';
import reducer, {
  setOnlineStatus,
  queueAction,
  removeFromQueue,
  incrementRetry,
  setSyncing,
  clearQueue,
  type OfflineState,
} from '@/store/slices/offlineSlice';

describe('offlineSlice', () => {
  const initialState: OfflineState = {
    isOnline: true,
    queue: [],
    syncing: false,
    lastSyncAt: null,
  };

  describe('setOnlineStatus', () => {
    it('should set online status to false', () => {
      const state = reducer(initialState, setOnlineStatus(false));
      expect(state.isOnline).toBe(false);
    });

    it('should set online status to true', () => {
      const offlineState = { ...initialState, isOnline: false };
      const state = reducer(offlineState, setOnlineStatus(true));
      expect(state.isOnline).toBe(true);
    });
  });

  describe('queueAction', () => {
    it('should add an action to the queue with auto-generated id and timestamp', () => {
      const state = reducer(
        initialState,
        queueAction({ type: 'CREATE_STUDENT', payload: { name: 'John' } })
      );
      expect(state.queue).toHaveLength(1);
      expect(state.queue[0].type).toBe('CREATE_STUDENT');
      expect(state.queue[0].payload).toEqual({ name: 'John' });
      expect(state.queue[0].retries).toBe(0);
      expect(state.queue[0].id).toBeDefined();
      expect(state.queue[0].timestamp).toBeDefined();
    });

    it('should append multiple actions to the queue', () => {
      let state = reducer(
        initialState,
        queueAction({ type: 'ACTION_1', payload: {} })
      );
      state = reducer(state, queueAction({ type: 'ACTION_2', payload: {} }));
      expect(state.queue).toHaveLength(2);
      expect(state.queue[0].type).toBe('ACTION_1');
      expect(state.queue[1].type).toBe('ACTION_2');
    });
  });

  describe('removeFromQueue', () => {
    it('should remove a specific action by id', () => {
      const stateWithItems: OfflineState = {
        ...initialState,
        queue: [
          { id: 'item1', type: 'A', payload: {}, timestamp: 1000, retries: 0 },
          { id: 'item2', type: 'B', payload: {}, timestamp: 2000, retries: 0 },
        ],
      };
      const state = reducer(stateWithItems, removeFromQueue('item1'));
      expect(state.queue).toHaveLength(1);
      expect(state.queue[0].id).toBe('item2');
    });

    it('should do nothing if id not found', () => {
      const stateWithItems: OfflineState = {
        ...initialState,
        queue: [
          { id: 'item1', type: 'A', payload: {}, timestamp: 1000, retries: 0 },
        ],
      };
      const state = reducer(stateWithItems, removeFromQueue('nonexistent'));
      expect(state.queue).toHaveLength(1);
    });
  });

  describe('incrementRetry', () => {
    it('should increment retry count for matching item', () => {
      const stateWithItems: OfflineState = {
        ...initialState,
        queue: [
          { id: 'item1', type: 'A', payload: {}, timestamp: 1000, retries: 0 },
          { id: 'item2', type: 'B', payload: {}, timestamp: 2000, retries: 2 },
        ],
      };
      const state = reducer(stateWithItems, incrementRetry('item2'));
      expect(state.queue[1].retries).toBe(3);
      expect(state.queue[0].retries).toBe(0); // unchanged
    });

    it('should do nothing if id not found', () => {
      const stateWithItems: OfflineState = {
        ...initialState,
        queue: [
          { id: 'item1', type: 'A', payload: {}, timestamp: 1000, retries: 1 },
        ],
      };
      const state = reducer(stateWithItems, incrementRetry('nonexistent'));
      expect(state.queue[0].retries).toBe(1);
    });
  });

  describe('setSyncing', () => {
    it('should set syncing to true without updating lastSyncAt', () => {
      const state = reducer(initialState, setSyncing(true));
      expect(state.syncing).toBe(true);
      expect(state.lastSyncAt).toBeNull();
    });

    it('should set syncing to false and update lastSyncAt', () => {
      const syncingState = { ...initialState, syncing: true };
      const state = reducer(syncingState, setSyncing(false));
      expect(state.syncing).toBe(false);
      expect(state.lastSyncAt).toBeGreaterThan(0);
    });
  });

  describe('clearQueue', () => {
    it('should remove all items from the queue', () => {
      const stateWithItems: OfflineState = {
        ...initialState,
        queue: [
          { id: 'item1', type: 'A', payload: {}, timestamp: 1000, retries: 0 },
          { id: 'item2', type: 'B', payload: {}, timestamp: 2000, retries: 1 },
        ],
      };
      const state = reducer(stateWithItems, clearQueue());
      expect(state.queue).toHaveLength(0);
    });

    it('should handle clearing an already empty queue', () => {
      const state = reducer(initialState, clearQueue());
      expect(state.queue).toHaveLength(0);
    });
  });
});
