import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

type Theme = "light" | "dark";

export interface FileNode {
  name: string;
  path: string;
  isDir: boolean;
  children?: FileNode[];
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
}

interface AppState {
  theme: Theme;
  toggleTheme: () => void;
  setTheme: (theme: Theme) => void;
  sidebarCollapsed: boolean;
  toggleSidebar: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  activeTab: "files" | "chat";
  setActiveTab: (tab: "files" | "chat") => void;
  currentFile: string | null;
  setCurrentFile: (file: string | null) => void;
  currentContent: string;
  setCurrentContent: (content: string) => void;
  fileTree: FileNode[];
  setFileTree: (tree: FileNode[]) => void;
  isSaved: boolean;
  setIsSaved: (saved: boolean) => void;
  lastSavedTime: Date | null;
  setLastSavedTime: (time: Date | null) => void;
  focusMode: boolean;
  setFocusMode: (mode: boolean) => void;
  chatMessages: ChatMessage[];
  addChatMessage: (message: ChatMessage) => void;
  clearChat: () => void;
  isFirstRun: boolean;
  setIsFirstRun: (first: boolean) => void;
}

export const useStore = create<AppState>()(
  persist(
    (set) => ({
      theme: "dark",
      toggleTheme: () =>
        set((state) => ({
          theme: state.theme === "light" ? "dark" : "light",
        })),
      setTheme: (theme) => set({ theme }),
      sidebarCollapsed: false,
      toggleSidebar: () =>
        set((state) => ({
          sidebarCollapsed: !state.sidebarCollapsed,
        })),
      setSidebarCollapsed: (collapsed) =>
        set({ sidebarCollapsed: collapsed }),
      activeTab: "files",
      setActiveTab: (tab) => set({ activeTab: tab }),
      currentFile: null,
      setCurrentFile: (file) => set({ currentFile: file }),
      currentContent: "",
      setCurrentContent: (content) => set({ currentContent: content }),
      fileTree: [],
      setFileTree: (tree) => set({ fileTree: tree }),
      isSaved: true,
      setIsSaved: (saved) => set({ isSaved: saved }),
      lastSavedTime: null,
      setLastSavedTime: (time) => set({ lastSavedTime: time }),
      focusMode: false,
      setFocusMode: (mode) => set({ focusMode: mode }),
      chatMessages: [],
      addChatMessage: (message) =>
        set((state) => ({
          chatMessages: [...state.chatMessages, message],
        })),
      clearChat: () => set({ chatMessages: [] }),
      isFirstRun: true,
      setIsFirstRun: (first) => set({ isFirstRun: first }),
    }),
    {
      name: "writing-companion-storage",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        theme: state.theme,
        sidebarCollapsed: state.sidebarCollapsed,
        isFirstRun: state.isFirstRun,
      }),
    }
  )
);
