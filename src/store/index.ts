import { create } from 'zustand';
import type { Article, User, Message } from '../types';

interface AppStore {
  currentUser: User | null;
  articles: Article[];
  selectedArticle: Article | null;
  messages: Message[];
  activeChatRoom: string | null;
  setCurrentUser: (user: User | null) => void;
  setArticles: (articles: Article[]) => void;
  setSelectedArticle: (article: Article | null) => void;
  setMessages: (messages: Message[]) => void;
  setActiveChatRoom: (room: string | null) => void;
  addMessage: (message: Message) => void;
}

export const useStore = create<AppStore>((set) => ({
  currentUser: null,
  articles: [],
  selectedArticle: null,
  messages: [],
  activeChatRoom: null,
  setCurrentUser: (user) => set({ currentUser: user }),
  setArticles: (articles) => set({ articles }),
  setSelectedArticle: (article) => set({ selectedArticle: article }),
  setMessages: (messages) => set({ messages }),
  setActiveChatRoom: (room) => set({ activeChatRoom: room }),
  addMessage: (message) => set((state) => ({ messages: [...state.messages, message] })),
}));
