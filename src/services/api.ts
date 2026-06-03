import axios from 'axios';
import type { Article, AuthSession, Comment, SearchArticleResult, Share, User } from '../types';

export const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';
export const CHAT_WS_BASE = import.meta.env.VITE_CHAT_WS_URL || 'ws://localhost:8006';

const tokenStorageKey = 'newfeed.auth';
const articleCacheKey = 'newfeed.publishedArticles';

type TokenResponse = {
  access_token?: string;
  accessToken?: string;
  refresh_token?: string;
  refreshToken?: string;
  token_type?: string;
  tokenType?: string;
  expires_in?: number;
  expiresIn?: number;
};

type RegisterResponse = {
  id: string;
  email: string;
  role?: string;
  first_name?: string;
  firstName?: string;
  last_name?: string;
  lastName?: string;
};

type ValidateResponse = {
  user_id?: string;
  userId?: string;
  email?: string;
  role?: string;
};

const getTokenResponseValue = (tokens: TokenResponse) => ({
  access_token: tokens.access_token || tokens.accessToken || '',
  refresh_token: tokens.refresh_token || tokens.refreshToken || '',
  token_type: tokens.token_type || tokens.tokenType || 'Bearer',
  expires_in: tokens.expires_in || tokens.expiresIn || 0,
});

export const getStoredSession = (): AuthSession | null => {
  const stored = localStorage.getItem(tokenStorageKey);
  return stored ? (JSON.parse(stored) as AuthSession) : null;
};

export const setStoredSession = (session: AuthSession | null) => {
  if (!session) {
    localStorage.removeItem(tokenStorageKey);
    return;
  }

  localStorage.setItem(tokenStorageKey, JSON.stringify(session));
};

const getCachedArticles = (): Article[] => {
  const stored = localStorage.getItem(articleCacheKey);
  return stored ? (JSON.parse(stored) as Article[]) : [];
};

const setCachedArticles = (articles: Article[]) => {
  localStorage.setItem(articleCacheKey, JSON.stringify(articles.slice(0, 100)));
};

export const getDiscussionRoomName = (title: string) => `${title.trim()} Live Discussion`;

export const cacheArticle = (article: Article) => {
  const current = getCachedArticles();
  setCachedArticles([article, ...current.filter((item) => item.id !== article.id)]);
};

const apiClient = axios.create({
  baseURL: API_BASE,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true,
});

apiClient.interceptors.request.use((config) => {
  const session = getStoredSession();
  if (session?.access_token) {
    config.headers.Authorization = `${session.token_type || 'Bearer'} ${session.access_token}`;
  }
  return config;
});

const toArticle = (result: SearchArticleResult, requestedCategory?: string): Article => {
  const id = result.article_id || result.articleId || crypto.randomUUID();
  const cached = getCachedArticles().find((article) => article.id === id);
  if (cached) {
    return {
      ...cached,
      score: result.score,
    };
  }

  return {
    id,
    author_id: 'newfeed',
    title: result.title,
    content: result.snippet || 'No preview is available for this article yet.',
    category: requestedCategory || 'General',
    tags: [],
    discussion_room_name: getDiscussionRoomName(result.title),
    score: result.score,
  };
};

export const authService = {
  async register(data: {
    email: string;
    password: string;
    first_name: string;
    last_name: string;
  }) {
    const response = await apiClient.post<RegisterResponse>('/v1/auth/register', data);
    return response.data;
  },

  async login(email: string, password: string): Promise<AuthSession> {
    const response = await apiClient.post<TokenResponse>('/v1/auth/login', { email, password });
    const tokens = getTokenResponseValue(response.data);
    if (!tokens.access_token || !tokens.refresh_token) {
      throw new Error('Login response did not include tokens.');
    }

    const validate = await apiClient.get<ValidateResponse>('/v1/auth/validate', {
      params: { access_token: tokens.access_token },
    });
    const claims = validate.data;
    const user: User = {
      user_id: claims.user_id || claims.userId || email,
      display_name: claims.email || email,
      email: claims.email || email,
      role: claims.role || 'reader',
      bio: '',
    };

    const session = { user, ...tokens };
    setStoredSession(session);
    return session;
  },

  async registerAndLogin(data: {
    email: string;
    password: string;
    first_name: string;
    last_name: string;
  }): Promise<AuthSession> {
    await this.register(data);
    const session = await this.login(data.email, data.password);
    session.user.display_name = `${data.first_name} ${data.last_name}`.trim() || data.email;
    setStoredSession(session);
    return session;
  },

  async logout() {
    await apiClient.post('/v1/auth/logout').catch(() => undefined);
    setStoredSession(null);
  },
};

export const newsService = {
  publishArticle: (data: {
    id: string;
    author_id: string;
    title: string;
    content: string;
    category: string;
    tags: string[];
  }) => apiClient.post<{ status: string; discussion_room_name?: string; discussionRoomName?: string }>('/v1/articles/publish', data),

  searchArticles: async (params: {
    q?: string;
    category?: string;
    tag?: string;
    limit?: number;
  } = {}) => {
    const response = await apiClient.get<{ results?: SearchArticleResult[] }>('/v1/search/articles', {
      params: {
        q: params.q,
        category: params.category,
        tag: params.tag,
        limit: params.limit || 30,
      },
    });

    return (response.data.results || []).map((result) => toArticle(result, params.category));
  },

  indexArticle: (article: Article) =>
    apiClient.post('/v1/search/articles', {
      article_id: article.id,
      title: article.title,
      content: article.content,
      category: article.category,
      tags: article.tags,
    }),

  getUserArticles: async (userId: string, limit = 20) => {
    const response = await apiClient.get<Article[] | { articles?: Article[] }>(`/v1/users/${userId}/articles`, {
      params: { limit },
    });
    return Array.isArray(response.data) ? response.data : response.data.articles || [];
  },

  getComments: async (articleId: string, limit = 50) => {
    const response = await apiClient.get<Comment[] | { comments?: Comment[] }>(
      `/v1/articles/${articleId}/comments`,
      { params: { limit } },
    );
    return Array.isArray(response.data) ? response.data : response.data.comments || [];
  },

  createComment: (articleId: string, userId: string, body: string, parentId?: string) =>
    apiClient.post<Comment>(`/v1/articles/${articleId}/comments`, {
      user_id: userId,
      parent_id: parentId,
      body,
    }),

  shareArticle: (articleId: string, userId: string, caption: string, visibility = 'public') =>
    apiClient.post<Share>(`/v1/articles/${articleId}/share`, {
      user_id: userId,
      caption,
      visibility,
    }),

  getUserShares: async (userId: string, limit = 20) => {
    const response = await apiClient.get<Share[] | { shares?: Share[] }>(`/v1/users/${userId}/shares`, {
      params: { limit },
    });
    return Array.isArray(response.data) ? response.data : response.data.shares || [];
  },

  getCachedArticles,
};

export const userService = {
  upsertProfile: (data: { user_id: string; display_name: string; bio: string }) =>
    apiClient.put(`/v1/users/${data.user_id}/profile`, data),

  followUser: (follower_id: string, followed_id: string) =>
    apiClient.post(`/v1/users/${follower_id}/following/${followed_id}`),

  followTopic: (user_id: string, topic: string) =>
    apiClient.post(`/v1/users/${user_id}/topics/${encodeURIComponent(topic)}`),

  getProfile: (user_id: string) => apiClient.get<User>(`/v1/users/${user_id}/profile`),
};

export const chatService = {
  roomUrl: (roomName: string, user: User) => {
    const room = encodeURIComponent(roomName);
    const userId = encodeURIComponent(user.user_id);
    return `${CHAT_WS_BASE}/ws/rooms/${room}?user_id=${userId}`;
  },
};

export default apiClient;
