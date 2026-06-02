import axios from 'axios';
import type { Article, User, SearchArticleResult } from '../types';

export const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';
export const CHAT_WS_BASE = import.meta.env.VITE_CHAT_WS_URL || 'ws://localhost:8006';

const apiClient = axios.create({
  baseURL: API_BASE,
  headers: {
    'Content-Type': 'application/json',
  },
});

const toArticle = (result: SearchArticleResult): Article => {
  const roomName = `${result.title} Live Discussion`;

  return {
    id: result.article_id,
    author_id: 'newfeed',
    title: result.title,
    content: result.snippet || 'No preview is available for this article yet.',
    category: 'General',
    tags: [],
    discussion_room_name: roomName,
    score: result.score,
  };
};

export const newsService = {
  publishArticle: (data: {
    id: string;
    author_id: string;
    title: string;
    content: string;
    category: string;
    tags: string[];
  }) => apiClient.post<{ status: string; discussion_room_name: string }>('/v1/articles/publish', data),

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

    return (response.data.results || []).map(toArticle);
  },

  indexArticle: (article: Article) =>
    apiClient.post('/v1/search/articles', {
      article_id: article.id,
      title: article.title,
      content: article.content,
      category: article.category,
      tags: article.tags,
    }),
};

export const userService = {
  upsertProfile: (data: { user_id: string; display_name: string; bio: string }) =>
    apiClient.put(`/v1/users/${data.user_id}/profile`, data),

  followUser: (follower_id: string, followed_id: string) =>
    apiClient.post(`/v1/users/${follower_id}/following/${followed_id}`),

  followTopic: (user_id: string, topic: string) =>
    apiClient.post(`/v1/users/${user_id}/topics/${encodeURIComponent(topic)}`),
};

export const chatService = {
  roomUrl: (roomName: string, user: User) => {
    const room = encodeURIComponent(roomName);
    const userId = encodeURIComponent(user.user_id);
    return `${CHAT_WS_BASE}/ws/rooms/${room}?user_id=${userId}`;
  },
};

export default apiClient;
