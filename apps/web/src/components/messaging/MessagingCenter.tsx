'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCheck,
  Loader2,
  MessageSquare,
  Search,
  Send,
} from 'lucide-react';
import { UserRole } from '@top-one/shared';
import { useAuth } from '@/components/auth/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  ChatMessageItem,
  ConversationItem,
  formatIstTimestamp,
  listConversationMessages,
  listConversations,
  markConversationRead,
  sendConversationMessage,
} from '@/lib/api/communications';
import { createMessagingSocket } from '@/lib/api/socket';
import { cn } from '@/lib/utils';
import type { Socket } from 'socket.io-client';

interface MessagingCenterProps {
  initialConversationId?: string | null;
}

/**
 * Reusable real-time customer-owner messaging interface.
 * Can be rendered inside a modal drawer today and inside Phase 6/7 dashboards later.
 */
export function MessagingCenter({
  initialConversationId = null,
}: MessagingCenterProps) {
  const { user } = useAuth();
  const socketRef = useRef<Socket | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeId, setActiveId] = useState<string | null>(initialConversationId);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [draft, setDraft] = useState('');
  const [typingName, setTypingName] = useState<string | null>(null);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mobileShowThread, setMobileShowThread] = useState(
    Boolean(initialConversationId),
  );

  const loadConversations = useCallback(async () => {
    if (!user) return;
    setLoadingList(true);
    try {
      const list = await listConversations();
      setConversations(list);
      if (!activeId && list.length > 0) {
        setActiveId(initialConversationId || list[0].id);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load conversations.',
      );
    } finally {
      setLoadingList(false);
    }
  }, [user, activeId, initialConversationId]);

  const loadMessages = useCallback(
    async (convId: string) => {
      setLoadingMessages(true);
      setError(null);
      try {
        const res = await listConversationMessages(convId);
        setMessages(res.items);
        await markConversationRead(convId);
        setConversations((prev) =>
          prev.map((c) =>
            c.id === convId
              ? {
                  ...c,
                  ...(user?.role === UserRole.OWNER_ADMIN
                    ? { unreadByAdmin: 0 }
                    : { unreadByCustomer: 0 }),
                }
              : c,
          ),
        );
      } catch (err) {
        setError(
          err instanceof Error ? err.message : 'Unable to load messages.',
        );
      } finally {
        setLoadingMessages(false);
      }
    },
    [user?.role],
  );

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    if (initialConversationId) {
      setActiveId(initialConversationId);
      setMobileShowThread(true);
    }
  }, [initialConversationId]);

  useEffect(() => {
    if (!activeId) return;
    loadMessages(activeId);
  }, [activeId, loadMessages]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  useEffect(() => {
    if (!user) return;
    const socket = createMessagingSocket();
    socketRef.current = socket;

    socket.on('connect', () => {
      if (activeId) {
        socket.emit('conversation:join', { conversationId: activeId });
      }
    });

    socket.on(
      'message:new',
      (payload: { conversationId: string; message: ChatMessageItem }) => {
        setConversations((prev) => {
          const updated = prev.map((c) =>
            c.id === payload.conversationId
              ? {
                  ...c,
                  lastMessageAt: payload.message.createdAt,
                  messages: [payload.message],
                }
              : c,
          );
          return [...updated].sort((a, b) =>
            b.lastMessageAt.localeCompare(a.lastMessageAt),
          );
        });

        if (payload.conversationId === activeId) {
          setMessages((prev) => {
            if (prev.some((m) => m.id === payload.message.id)) return prev;
            return [...prev, payload.message];
          });
          if (payload.message.senderId !== user.id) {
            markConversationRead(payload.conversationId).catch(() => {});
          }
        }
      },
    );

    socket.on(
      'conversation:read',
      (payload: { conversationId: string; readByUserId: string; readAt: string }) => {
        if (
          payload.conversationId === activeId &&
          payload.readByUserId !== user.id
        ) {
          setMessages((prev) =>
            prev.map((m) =>
              m.senderId === user.id && !m.readAt
                ? { ...m, readAt: payload.readAt }
                : m,
            ),
          );
        }
      },
    );

    socket.on(
      'typing:update',
      (payload: {
        conversationId: string;
        userId: string;
        userName: string;
        isTyping: boolean;
      }) => {
        if (payload.conversationId === activeId && payload.userId !== user.id) {
          setTypingName(payload.isTyping ? payload.userName : null);
        }
      },
    );

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [user, activeId]);

  useEffect(() => {
    if (activeId && socketRef.current?.connected) {
      socketRef.current.emit('conversation:join', { conversationId: activeId });
    }
  }, [activeId]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!activeId || !draft.trim() || sending) return;
    const text = draft.trim();
    setSending(true);
    setError(null);

    try {
      const msg = await sendConversationMessage(activeId, text);
      setDraft('');
      setMessages((prev) => {
        if (prev.some((m) => m.id === msg.id)) return prev;
        return [...prev, msg];
      });
      socketRef.current?.emit('typing:update', {
        conversationId: activeId,
        isTyping: false,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send message.');
    } finally {
      setSending(false);
    }
  }

  const activeConversation =
    conversations.find((c) => c.id === activeId) || null;
  const filteredConversations = conversations.filter((conv) => {
    if (!searchTerm.trim()) return true;
    const q = searchTerm.trim().toLowerCase();
    return (
      conv.customer.name.toLowerCase().includes(q) ||
      (conv.customer.phone || '').toLowerCase().includes(q) ||
      (conv.property?.title || '').toLowerCase().includes(q) ||
      (conv.enquiry?.subject || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="grid h-[540px] overflow-hidden rounded-lg border border-neutral-200 bg-white md:grid-cols-[280px_1fr]">
      {/* Conversation List */}
      <aside
        className={cn(
          'flex flex-col border-r border-neutral-200 bg-[#FAF9F6]',
          mobileShowThread ? 'hidden md:flex' : 'flex',
        )}
      >
        <div className="space-y-2 border-b border-neutral-200 px-4 py-3">
          <h3 className="font-serif text-lg font-semibold text-brand-black">
            Conversations
          </h3>
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-neutral-400" />
            <Input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search customer or listing..."
              className="h-8 pl-8 text-xs"
            />
          </div>
        </div>

        <div className="flex-1 divide-y divide-neutral-200 overflow-y-auto">
          {loadingList ? (
            <div className="flex items-center justify-center py-10 text-xs text-neutral-500">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Loading...
            </div>
          ) : filteredConversations.length === 0 ? (
            <div className="px-4 py-10 text-center text-xs text-neutral-500">
              <MessageSquare className="mx-auto mb-2 h-6 w-6 text-brand-gold" />
              {conversations.length === 0
                ? 'No conversations yet. Start one from any property page or enquiry.'
                : 'No matching conversations.'}
            </div>
          ) : (
            filteredConversations.map((conv) => {
              const unread =
                user?.role === UserRole.OWNER_ADMIN
                  ? conv.unreadByAdmin
                  : conv.unreadByCustomer;
              const title =
                conv.property?.title ||
                conv.enquiry?.subject ||
                'General Consultation';
              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => {
                    setActiveId(conv.id);
                    setMobileShowThread(true);
                  }}
                  className={cn(
                    'flex w-full flex-col gap-1 px-4 py-3 text-left transition-colors',
                    conv.id === activeId
                      ? 'bg-brand-gold/15'
                      : 'hover:bg-neutral-100',
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-semibold text-brand-black">
                      {user?.role === UserRole.OWNER_ADMIN
                        ? `${conv.customer.name} · ${title}`
                        : title}
                    </span>
                    {unread > 0 ? (
                      <span className="rounded-full bg-brand-gold px-1.5 py-0.5 text-[10px] font-bold text-brand-black">
                        {unread}
                      </span>
                    ) : null}
                  </div>
                  <p className="truncate text-[11px] text-neutral-500">
                    {conv.messages[0]?.body || 'No messages yet'}
                  </p>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Active Message Thread */}
      <section
        className={cn(
          'flex flex-col bg-white',
          !mobileShowThread ? 'hidden md:flex' : 'flex',
        )}
      >
        <div className="flex items-center gap-3 border-b border-neutral-200 px-4 py-3">
          <button
            type="button"
            onClick={() => setMobileShowThread(false)}
            aria-label="Back to conversations"
            className="rounded p-1 text-neutral-600 hover:bg-neutral-100 md:hidden"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-brand-black">
              {activeConversation?.property?.title ||
                activeConversation?.enquiry?.subject ||
                'Top One Properties Consultant'}
            </p>
            <p className="text-[11px] text-neutral-500">
              {typingName
                ? `${typingName} is typing...`
                : 'Private encrypted session channel'}
            </p>
          </div>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {!activeId ? (
            <div className="flex h-full items-center justify-center text-xs text-neutral-500">
              Select a conversation to view messages.
            </div>
          ) : loadingMessages ? (
            <div className="flex h-full items-center justify-center text-xs text-neutral-500">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Loading messages...
            </div>
          ) : messages.length === 0 ? (
            <div className="flex h-full items-center justify-center text-xs text-neutral-500">
              Send your first message to Deepak Budhiraja below.
            </div>
          ) : (
            messages.map((msg) => {
              const isMine = msg.senderId === user?.id;
              return (
                <div
                  key={msg.id}
                  className={cn(
                    'flex flex-col',
                    isMine ? 'items-end' : 'items-start',
                  )}
                >
                  <div
                    className={cn(
                      'max-w-[80%] rounded-lg px-3.5 py-2.5 text-sm leading-relaxed',
                      isMine
                        ? 'bg-brand-black text-brand-white'
                        : 'border border-neutral-200 bg-[#FAF9F6] text-brand-black',
                    )}
                  >
                    <p className="whitespace-pre-wrap break-words">{msg.body}</p>
                  </div>
                  <div className="mt-1 flex items-center gap-1.5 text-[10px] text-neutral-400">
                    <span>{formatIstTimestamp(msg.createdAt)} IST</span>
                    {isMine ? (
                      <span className="inline-flex items-center gap-0.5 text-brand-gold">
                        <CheckCheck className="h-3 w-3" />
                        {msg.readAt ? 'Read' : 'Sent'}
                      </span>
                    ) : null}
                  </div>
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        {error ? (
          <p role="alert" className="px-4 py-1.5 text-xs text-red-600">
            {error}
          </p>
        ) : null}

        <form
          onSubmit={handleSend}
          className="flex items-center gap-2 border-t border-neutral-200 p-3"
        >
          <Input
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              if (activeId) {
                socketRef.current?.emit('typing:update', {
                  conversationId: activeId,
                  isTyping: e.target.value.trim().length > 0,
                });
              }
            }}
            placeholder={
              activeId
                ? 'Type your message...'
                : 'Select a conversation first...'
            }
            disabled={!activeId || sending}
            maxLength={2000}
          />
          <Button
            type="submit"
            variant="gold"
            size="icon"
            disabled={!activeId || !draft.trim() || sending}
            aria-label="Send message"
          >
            {sending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </Button>
        </form>
      </section>
    </div>
  );
}

