import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Loader2, MessageSquareText, Send, Wifi, WifiOff } from 'lucide-react';
import type { Article, Message, User } from '../types';
import { CHAT_WS_BASE, chatService } from '../services/api';

interface ChatPanelProps {
  currentUser: User;
  selectedArticle: Article | null;
}

type ConnectionState = 'connecting' | 'online' | 'offline';

type ChatSocketPayload =
  | {
      type: 'message';
      message: {
        id: string;
        room_id?: string;
        room_name?: string;
        user_id: string;
        body?: string;
        content?: string;
        created_at: string;
      };
    }
  | {
      type: 'typing';
      room_id: string;
      user_id: string;
    }
  | {
      type: 'error';
      error: string;
    };

const roomStorageKey = (roomId: string) => `newfeed.messages.${roomId}`;

const loadStoredMessages = (roomId: string, roomLabel: string): Message[] => {
  const stored = localStorage.getItem(roomStorageKey(roomId));
  if (stored) return JSON.parse(stored) as Message[];

  return [
    {
      id: `welcome-${roomId}`,
      room_name: roomId,
      user_id: 'newsdesk',
      content: `Room "${roomLabel}" is ready. Messages are saved locally when the chat service is offline.`,
      created_at: new Date(Date.now() - 1000 * 60 * 20).toISOString(),
    },
  ];
};

const normalizeSocketMessage = (
  roomId: string,
  payload: ChatSocketPayload,
): Message | null => {
  if (payload.type !== 'message') return null;

  return {
    id: payload.message.id,
    room_name: payload.message.room_name || payload.message.room_id || roomId,
    user_id: payload.message.user_id,
    content: payload.message.content || payload.message.body || '',
    created_at: payload.message.created_at,
  };
};

export default function ChatPanel({ currentUser, selectedArticle }: ChatPanelProps) {
  const roomId = selectedArticle?.id || 'general';
  const roomLabel = selectedArticle?.discussion_room_name || 'General Live Discussion';
  const roomTitle = selectedArticle?.title || 'General discussion';

  return (
    <ChatRoom
      key={roomId}
      currentUser={currentUser}
      roomId={roomId}
      roomLabel={roomLabel}
      roomTitle={roomTitle}
    />
  );
}

interface ChatRoomProps {
  currentUser: User;
  roomId: string;
  roomLabel: string;
  roomTitle: string;
}

function ChatRoom({ currentUser, roomId, roomLabel, roomTitle }: ChatRoomProps) {
  const [messages, setMessages] = useState<Message[]>(() => loadStoredMessages(roomId, roomLabel));
  const [messageText, setMessageText] = useState('');
  const [connection, setConnection] = useState<ConnectionState>('connecting');
  const [typingUser, setTypingUser] = useState('');
  const socketRef = useRef<WebSocket | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const socket = new WebSocket(chatService.roomUrl(roomId, currentUser));
    socketRef.current = socket;

    socket.onopen = () => setConnection('online');
    socket.onclose = () => setConnection('offline');
    socket.onerror = () => setConnection('offline');
    socket.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data) as ChatSocketPayload;
        if (payload.type === 'typing' && payload.user_id !== currentUser.user_id) {
          setTypingUser(payload.user_id);
          window.setTimeout(() => setTypingUser(''), 1400);
          return;
        }

        const incomingMessage = normalizeSocketMessage(roomId, payload);
        if (incomingMessage) {
          if (incomingMessage.user_id === currentUser.user_id) return;
          setMessages((current) =>
            current.some((message) => message.id === incomingMessage.id)
              ? current
              : [...current, incomingMessage],
          );
        }
      } catch {
        setConnection('offline');
      }
    };

    return () => {
      socket.close();
    };
  }, [roomId, currentUser]);

  useEffect(() => {
    localStorage.setItem(roomStorageKey(roomId), JSON.stringify(messages.slice(-100)));
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, roomId]);

  const sendTyping = () => {
    if (socketRef.current?.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify({ type: 'typing' }));
    }
  };

  const handleSendMessage = (event: FormEvent) => {
    event.preventDefault();
    const content = messageText.trim();
    if (!content) return;

    const optimisticMessage: Message = {
      id: crypto.randomUUID(),
      room_name: roomId,
      user_id: currentUser.user_id,
      content,
      created_at: new Date().toISOString(),
    };

    setMessages((current) => [...current, optimisticMessage]);
    setMessageText('');

    if (socketRef.current?.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify({ type: 'message', body: content }));
    } else {
      setConnection('offline');
    }
  };

  return (
    <aside className="chat-panel" aria-label="Article discussion">
      <header className="chat-header">
        <div>
          <p className="eyebrow">Live room</p>
          <h2>{roomTitle}</h2>
        </div>
        <span className={`status-pill ${connection}`}>
          {connection === 'connecting' && <Loader2 size={14} className="spin" aria-hidden="true" />}
          {connection === 'online' && <Wifi size={14} aria-hidden="true" />}
          {connection === 'offline' && <WifiOff size={14} aria-hidden="true" />}
          {connection === 'online' ? 'Live' : connection === 'offline' ? 'Local' : 'Join'}
        </span>
      </header>

      <div className="room-name">
        <MessageSquareText size={16} aria-hidden="true" />
        <span>{roomLabel}</span>
      </div>

      <div className="message-list">
        {messages.map((message) => {
          const mine = message.user_id === currentUser.user_id;

          return (
            <div key={message.id} className={`message-line ${mine ? 'mine' : ''}`}>
              <div className="message-bubble">
                {!mine && <p className="message-author">{message.user_id}</p>}
                <p>{message.content}</p>
                <time>
                  {new Date(message.created_at).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </time>
              </div>
            </div>
          );
        })}
        {typingUser && <p className="typing-note">{typingUser} is typing...</p>}
        <div ref={messagesEndRef} />
      </div>

      <form className="message-form" onSubmit={handleSendMessage}>
        <input
          value={messageText}
          onChange={(event) => {
            setMessageText(event.target.value);
            sendTyping();
          }}
          placeholder="Write a message"
          aria-label="Message"
        />
        <button type="submit" disabled={!messageText.trim()} title="Send message">
          <Send size={18} aria-hidden="true" />
        </button>
      </form>

      <p className="api-footnote">Chat: {CHAT_WS_BASE}</p>
    </aside>
  );
}
