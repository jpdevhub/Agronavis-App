import { create } from 'zustand';

/**
 * Whether the quick-ask sheet is open.
 *
 * The button that opens it lives in the navigation row and the sheet itself
 * is mounted once above the tabs, so the two cannot pass a callback between
 * them. One flag is cheaper than threading a handler through the navigator.
 */
interface QuickAskState {
  open: boolean;
  show: () => void;
  hide: () => void;
}

export const useQuickAskStore = create<QuickAskState>((set) => ({
  open: false,
  show: () => set({ open: true }),
  hide: () => set({ open: false }),
}));
