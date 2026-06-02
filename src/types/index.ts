export interface Article {
  id: string;
  author_id: string;
  title: string;
  content: string;
  category: string;
  tags: string[];
  discussion_room_name: string;
  created_at?: string;
  updated_at?: string;
  score?: number;
}

export interface User {
  user_id: string;
  display_name: string;
  bio: string;
  created_at?: string;
}

export interface Message {
  id: string;
  room_name: string;
  user_id: string;
  content: string;
  created_at: string;
}

export interface SearchArticleResult {
  article_id: string;
  title: string;
  snippet: string;
  score: number;
}

export interface ChatRoom {
  name: string;
  article_id: string;
  created_at: string;
}
