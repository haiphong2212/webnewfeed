import { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  Check,
  FilePlus,
  Loader2,
  MessageCircle,
  MessageSquare,
  RefreshCw,
  Search,
  Share2,
} from 'lucide-react';
import type { Article, Comment, User } from '../types';
import { API_BASE, cacheArticle, getDiscussionRoomName, newsService } from '../services/api';

const fallbackArticles: Article[] = [
  {
    id: 'local-react-ai',
    title: 'AI is reshaping how newsrooms build reader experiences',
    content:
      'Modern news products are combining fast article discovery, contextual summaries, and article-specific discussion rooms so readers can move from scanning headlines to asking questions without leaving the story.',
    category: 'Tech',
    author_id: 'editorial',
    tags: ['AI', 'Product'],
    discussion_room_name: 'AI reader experiences Live Discussion',
    created_at: new Date(Date.now() - 1000 * 60 * 44).toISOString(),
  },
  {
    id: 'local-markets',
    title: 'Businesses prioritize practical automation over broad experiments',
    content:
      'Teams are shifting budget toward narrowly scoped automation that shortens daily workflows, connects internal data, and keeps human review in the loop for sensitive decisions.',
    category: 'Business',
    author_id: 'marketdesk',
    tags: ['Automation', 'Operations'],
    discussion_room_name: 'Business automation Live Discussion',
    created_at: new Date(Date.now() - 1000 * 60 * 115).toISOString(),
  },
  {
    id: 'local-health',
    title: 'Health platforms focus on clearer patient communication',
    content:
      'Digital health teams are simplifying appointment follow-ups, lab result explanations, and secure messaging so patients can understand next steps with less friction.',
    category: 'Health',
    author_id: 'healthwire',
    tags: ['Health', 'UX'],
    discussion_room_name: 'Patient communication Live Discussion',
    created_at: new Date(Date.now() - 1000 * 60 * 190).toISOString(),
  },
  {
    id: 'local-science',
    title: 'Climate data tools make local risk easier to compare',
    content:
      'New dashboards are pairing satellite data with local measurements, giving planners a clearer view of flooding, heat, and infrastructure stress across neighborhoods.',
    category: 'Science',
    author_id: 'sciencenow',
    tags: ['Climate', 'Data'],
    discussion_room_name: 'Climate data tools Live Discussion',
    created_at: new Date(Date.now() - 1000 * 60 * 260).toISOString(),
  },
];

type SourceState = 'loading' | 'online' | 'offline';

interface NewsPanelProps {
  currentUser: User;
  selectedCategory: string;
  selectedArticle: Article | null;
  onSelectArticle: (article: Article) => void;
}

const bookmarkKey = 'newfeed.bookmarks';

const getStoredBookmarks = () => {
  const stored = localStorage.getItem(bookmarkKey);
  return stored ? (JSON.parse(stored) as string[]) : [];
};

export default function NewsPanel({
  currentUser,
  selectedCategory,
  selectedArticle,
  onSelectArticle,
}: NewsPanelProps) {
  const [articles, setArticles] = useState<Article[]>(() => [
    ...newsService.getCachedArticles(),
    ...fallbackArticles,
  ]);
  const [query, setQuery] = useState('');
  const [source, setSource] = useState<SourceState>('loading');
  const [error, setError] = useState('');
  const [bookmarks, setBookmarks] = useState<string[]>(getStoredBookmarks);
  const [publishing, setPublishing] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [comments, setComments] = useState<Comment[]>([]);
  const [commentText, setCommentText] = useState('');
  const [shareCaption, setShareCaption] = useState('');
  const [detailStatus, setDetailStatus] = useState('');
  const [draft, setDraft] = useState({
    title: '',
    content: '',
    category: selectedCategory === 'All' ? 'Tech' : selectedCategory,
    tags: '',
  });

  useEffect(() => {
    localStorage.setItem(bookmarkKey, JSON.stringify(bookmarks));
  }, [bookmarks]);

  useEffect(() => {
    const controller = new AbortController();

    async function loadArticles() {
      setSource('loading');
      setError('');
      try {
        const remoteArticles = await newsService.searchArticles({
          q: query.trim() || undefined,
          category: selectedCategory === 'All' ? undefined : selectedCategory,
          limit: 30,
        });

        if (controller.signal.aborted) return;

        if (remoteArticles.length > 0) {
          const cached = newsService.getCachedArticles();
          setArticles([
            ...cached.filter((cachedArticle) =>
              remoteArticles.every((remoteArticle) => remoteArticle.id !== cachedArticle.id),
            ),
            ...remoteArticles,
          ]);
          setSource('online');
        } else {
          setArticles([...newsService.getCachedArticles(), ...fallbackArticles]);
          setSource('online');
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        setArticles([...newsService.getCachedArticles(), ...fallbackArticles]);
        setSource('offline');
        setError(err instanceof Error ? err.message : 'Backend is not reachable.');
      }
    }

    const timer = window.setTimeout(loadArticles, 250);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [query, selectedCategory]);

  const visibleArticles = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    return articles.filter((article) => {
      const matchesCategory =
        selectedCategory === 'All' || article.category.toLowerCase() === selectedCategory.toLowerCase();
      const matchesQuery =
        !normalizedQuery ||
        [article.title, article.content, article.category, ...article.tags]
          .join(' ')
          .toLowerCase()
          .includes(normalizedQuery);

      return matchesCategory && matchesQuery;
    });
  }, [articles, query, selectedCategory]);

  useEffect(() => {
    if (!visibleArticles.length) return;

    if (!selectedArticle || !visibleArticles.some((article) => article.id === selectedArticle.id)) {
      onSelectArticle(visibleArticles[0]);
    }
  }, [visibleArticles, selectedArticle, onSelectArticle]);

  const toggleBookmark = (articleId: string) => {
    setBookmarks((current) =>
      current.includes(articleId)
        ? current.filter((id) => id !== articleId)
        : [...current, articleId],
    );
  };

  const publishArticle = async () => {
    const title = draft.title.trim();
    const content = draft.content.trim();
    const category = draft.category.trim() || 'General';
    const tags = draft.tags
      .split(',')
      .map((tag) => tag.trim())
      .filter(Boolean);
    if (!title || !content || !category) return;

    const article: Article = {
      id: crypto.randomUUID(),
      author_id: currentUser.user_id,
      title,
      content,
      category,
      tags,
      discussion_room_name: getDiscussionRoomName(title),
      created_at: new Date().toISOString(),
    };

    setPublishing(true);
    try {
      const response = await newsService.publishArticle(article);
      const published = {
        ...article,
        discussion_room_name:
          response.data.discussion_room_name ||
          response.data.discussionRoomName ||
          article.discussion_room_name,
      };
      await newsService.indexArticle(published);
      cacheArticle(published);
      setArticles((current) => [published, ...current.filter((article) => article.id !== published.id)]);
      onSelectArticle(published);
      setSource('online');
      setDraft({
        title: '',
        content: '',
        category: selectedCategory === 'All' ? 'Tech' : selectedCategory,
        tags: '',
      });
      setComposerOpen(false);
    } catch (err) {
      cacheArticle(article);
      setArticles((current) => [article, ...current.filter((item) => item.id !== article.id)]);
      onSelectArticle(article);
      setSource('offline');
      setError(err instanceof Error ? err.message : 'Article saved locally because backend rejected the request.');
    } finally {
      setPublishing(false);
    }
  };

  const activeArticle = selectedArticle || visibleArticles[0] || null;

  useEffect(() => {
    if (!activeArticle) {
      return;
    }

    let active = true;
    newsService
      .getComments(activeArticle.id)
      .then((items) => {
        if (active) setComments(items);
      })
      .catch(() => {
        if (active) setComments([]);
      });

    return () => {
      active = false;
    };
  }, [activeArticle]);

  const submitComment = async () => {
    if (!activeArticle || !commentText.trim()) return;
    const body = commentText.trim();
    setCommentText('');
    setDetailStatus('');

    try {
      const response = await newsService.createComment(activeArticle.id, currentUser.user_id, body);
      setComments((current) => [
        response.data || {
          id: crypto.randomUUID(),
          article_id: activeArticle.id,
          user_id: currentUser.user_id,
          body,
          created_at: new Date().toISOString(),
        },
        ...current,
      ]);
    } catch (error) {
      setDetailStatus(error instanceof Error ? error.message : 'Comment failed.');
    }
  };

  const shareCurrentArticle = async () => {
    if (!activeArticle || !shareCaption.trim()) return;
    setDetailStatus('');
    try {
      await newsService.shareArticle(activeArticle.id, currentUser.user_id, shareCaption.trim());
      setShareCaption('');
      setDetailStatus('Article shared to your profile.');
    } catch (error) {
      setDetailStatus(error instanceof Error ? error.message : 'Share failed.');
    }
  };

  return (
    <section className="news-panel" aria-label="News reader">
      <div className="article-list">
        <header className="panel-header">
          <div>
            <p className="eyebrow">News desk</p>
            <h2>Latest articles</h2>
          </div>
          <span className={`status-pill ${source}`}>
            {source === 'loading' && <Loader2 size={14} className="spin" aria-hidden="true" />}
            {source === 'online' && <Check size={14} aria-hidden="true" />}
            {source === 'offline' && <RefreshCw size={14} aria-hidden="true" />}
            {source === 'online' ? 'API online' : source === 'offline' ? 'Offline data' : 'Loading'}
          </span>
        </header>

        <div className="toolbar">
          <label className="search-box" htmlFor="article-search">
            <Search size={18} aria-hidden="true" />
            <input
              id="article-search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search news"
            />
          </label>
          <button
            className="icon-command"
            type="button"
            onClick={() => setComposerOpen((value) => !value)}
            disabled={publishing}
            title="Write an article"
          >
            <FilePlus size={18} />
          </button>
        </div>

        {composerOpen && (
          <form
            className="article-composer"
            onSubmit={(event) => {
              event.preventDefault();
              publishArticle();
            }}
          >
            <input
              value={draft.title}
              onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))}
              placeholder="Article title"
            />
            <textarea
              value={draft.content}
              onChange={(event) => setDraft((current) => ({ ...current, content: event.target.value }))}
              placeholder="Write the article content"
              rows={5}
            />
            <div className="form-grid two">
              <input
                value={draft.category}
                onChange={(event) => setDraft((current) => ({ ...current, category: event.target.value }))}
                placeholder="Category"
              />
              <input
                value={draft.tags}
                onChange={(event) => setDraft((current) => ({ ...current, tags: event.target.value }))}
                placeholder="Tags, comma separated"
              />
            </div>
            <button type="submit" disabled={publishing || !draft.title.trim() || !draft.content.trim()}>
              {publishing ? <Loader2 size={18} className="spin" /> : <FilePlus size={18} />}
              Publish and open room
            </button>
          </form>
        )}

        {error && <p className="api-note">Backend: {error}</p>}

        <div className="article-scroll">
          {visibleArticles.map((article) => {
            const isSelected = activeArticle?.id === article.id;
            const isBookmarked = bookmarks.includes(article.id);

            return (
              <article
                key={article.id}
                className={`article-row ${isSelected ? 'selected' : ''}`}
                onClick={() => onSelectArticle(article)}
              >
                <div className="article-row-main">
                  <div className="row-meta">
                    <span>{article.category}</span>
                    {article.created_at && (
                      <span>{new Date(article.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    )}
                  </div>
                  <h3>{article.title}</h3>
                  <p>{article.content}</p>
                  <div className="tag-strip">
                    {article.tags.slice(0, 3).map((tag) => (
                      <span key={tag}>{tag}</span>
                    ))}
                  </div>
                </div>
                <button
                  className="bookmark-button"
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    toggleBookmark(article.id);
                  }}
                  title={isBookmarked ? 'Remove bookmark' : 'Bookmark article'}
                >
                  {isBookmarked ? <BookmarkCheck size={18} /> : <Bookmark size={18} />}
                </button>
              </article>
            );
          })}

          {!visibleArticles.length && (
            <div className="empty-state">
              <Search size={28} aria-hidden="true" />
              <p>No articles match this filter.</p>
            </div>
          )}
        </div>
      </div>

      <article className="article-detail">
        {activeArticle ? (
          <>
            <header className="detail-header">
              <div className="row-meta">
                <span>{activeArticle.category}</span>
                <span>by {activeArticle.author_id}</span>
              </div>
              <h1>{activeArticle.title}</h1>
            </header>

            <div className="detail-body">
              <p>{activeArticle.content}</p>
              <div className="detail-tags">
                {activeArticle.tags.length ? (
                  activeArticle.tags.map((tag) => <span key={tag}>{tag}</span>)
                ) : (
                  <span>General</span>
                )}
              </div>
              <div className="discussion-target">
                <MessageCircle size={18} aria-hidden="true" />
                <span>{activeArticle.discussion_room_name}</span>
              </div>

              <section className="detail-actions" aria-label="Article actions">
                <form
                  className="comment-form"
                  onSubmit={(event) => {
                    event.preventDefault();
                    submitComment();
                  }}
                >
                  <label>
                    <MessageSquare size={16} aria-hidden="true" />
                    <input
                      value={commentText}
                      onChange={(event) => setCommentText(event.target.value)}
                      placeholder="Write a comment"
                    />
                  </label>
                  <button type="submit" disabled={!commentText.trim()}>
                    Send
                  </button>
                </form>

                <form
                  className="comment-form"
                  onSubmit={(event) => {
                    event.preventDefault();
                    shareCurrentArticle();
                  }}
                >
                  <label>
                    <Share2 size={16} aria-hidden="true" />
                    <input
                      value={shareCaption}
                      onChange={(event) => setShareCaption(event.target.value)}
                      placeholder="Share with a caption"
                    />
                  </label>
                  <button type="submit" disabled={!shareCaption.trim()}>
                    Share
                  </button>
                </form>

                {detailStatus && <p className="detail-status">{detailStatus}</p>}

                <div className="comment-list">
                  {comments.slice(0, 8).map((comment) => (
                    <article key={comment.id} className="comment-item">
                      <div>
                        <strong>{comment.user_id}</strong>
                        {comment.created_at && (
                          <time>
                            {new Date(comment.created_at).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </time>
                        )}
                      </div>
                      <p>{comment.body}</p>
                    </article>
                  ))}
                </div>
              </section>
            </div>
          </>
        ) : (
          <div className="empty-state">
            <Search size={28} aria-hidden="true" />
            <p>Select an article to start reading.</p>
          </div>
        )}
      </article>

      <div className="api-footnote">Gateway: {API_BASE}</div>
    </section>
  );
}
