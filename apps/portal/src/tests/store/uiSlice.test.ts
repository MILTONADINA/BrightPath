/**
 * Tests for uiSlice Redux slice
 */
import { describe, it, expect } from 'vitest';
import reducer, {
  toggleSidebar,
  setSidebarOpen,
  setTheme,
  addNotification,
  removeNotification,
  clearNotifications,
  type UIState,
} from '@/store/slices/uiSlice';

describe('uiSlice', () => {
  const initialState: UIState = {
    sidebarOpen: true,
    theme: 'system',
    notifications: [],
  };

  describe('toggleSidebar', () => {
    it('should toggle sidebar from open to closed', () => {
      const state = reducer(initialState, toggleSidebar());
      expect(state.sidebarOpen).toBe(false);
    });

    it('should toggle sidebar from closed to open', () => {
      const closedState = { ...initialState, sidebarOpen: false };
      const state = reducer(closedState, toggleSidebar());
      expect(state.sidebarOpen).toBe(true);
    });
  });

  describe('setSidebarOpen', () => {
    it('should set sidebar to open', () => {
      const closedState = { ...initialState, sidebarOpen: false };
      const state = reducer(closedState, setSidebarOpen(true));
      expect(state.sidebarOpen).toBe(true);
    });

    it('should set sidebar to closed', () => {
      const state = reducer(initialState, setSidebarOpen(false));
      expect(state.sidebarOpen).toBe(false);
    });
  });

  describe('setTheme', () => {
    it('should set theme to light', () => {
      const state = reducer(initialState, setTheme('light'));
      expect(state.theme).toBe('light');
    });

    it('should set theme to dark', () => {
      const state = reducer(initialState, setTheme('dark'));
      expect(state.theme).toBe('dark');
    });

    it('should set theme to system', () => {
      const darkState = { ...initialState, theme: 'dark' as const };
      const state = reducer(darkState, setTheme('system'));
      expect(state.theme).toBe('system');
    });
  });

  describe('addNotification', () => {
    it('should add a success notification with auto-generated id and timestamp', () => {
      const state = reducer(
        initialState,
        addNotification({ type: 'success', message: 'Student enrolled' })
      );
      expect(state.notifications).toHaveLength(1);
      expect(state.notifications[0].type).toBe('success');
      expect(state.notifications[0].message).toBe('Student enrolled');
      expect(state.notifications[0].id).toBeDefined();
      expect(state.notifications[0].timestamp).toBeGreaterThan(0);
    });

    it('should add an error notification', () => {
      const state = reducer(
        initialState,
        addNotification({ type: 'error', message: 'Failed to save' })
      );
      expect(state.notifications[0].type).toBe('error');
    });

    it('should add a warning notification', () => {
      const state = reducer(
        initialState,
        addNotification({ type: 'warning', message: 'Low balance' })
      );
      expect(state.notifications[0].type).toBe('warning');
    });

    it('should add an info notification', () => {
      const state = reducer(
        initialState,
        addNotification({ type: 'info', message: 'New update available' })
      );
      expect(state.notifications[0].type).toBe('info');
    });

    it('should append multiple notifications', () => {
      let state = reducer(
        initialState,
        addNotification({ type: 'success', message: 'First' })
      );
      state = reducer(
        state,
        addNotification({ type: 'error', message: 'Second' })
      );
      expect(state.notifications).toHaveLength(2);
    });
  });

  describe('removeNotification', () => {
    it('should remove a specific notification by id', () => {
      const stateWithNotifs: UIState = {
        ...initialState,
        notifications: [
          { id: 'n1', type: 'success', message: 'OK', timestamp: 1000 },
          { id: 'n2', type: 'error', message: 'Fail', timestamp: 2000 },
        ],
      };
      const state = reducer(stateWithNotifs, removeNotification('n1'));
      expect(state.notifications).toHaveLength(1);
      expect(state.notifications[0].id).toBe('n2');
    });

    it('should do nothing if id not found', () => {
      const stateWithNotifs: UIState = {
        ...initialState,
        notifications: [
          { id: 'n1', type: 'success', message: 'OK', timestamp: 1000 },
        ],
      };
      const state = reducer(stateWithNotifs, removeNotification('nonexistent'));
      expect(state.notifications).toHaveLength(1);
    });
  });

  describe('clearNotifications', () => {
    it('should remove all notifications', () => {
      const stateWithNotifs: UIState = {
        ...initialState,
        notifications: [
          { id: 'n1', type: 'success', message: 'OK', timestamp: 1000 },
          { id: 'n2', type: 'error', message: 'Fail', timestamp: 2000 },
          { id: 'n3', type: 'info', message: 'Info', timestamp: 3000 },
        ],
      };
      const state = reducer(stateWithNotifs, clearNotifications());
      expect(state.notifications).toHaveLength(0);
    });

    it('should handle clearing empty notifications', () => {
      const state = reducer(initialState, clearNotifications());
      expect(state.notifications).toHaveLength(0);
    });
  });
});
