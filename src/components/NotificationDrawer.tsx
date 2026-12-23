import React from 'react';
import { Bell, Check, CheckCheck, Package, Wrench, Megaphone, UserCheck, MessageSquare, X } from 'lucide-react';
import type { NotificationRecord } from '../types/kaalink';

interface NotificationDrawerProps {
  open: boolean;
  onClose: () => void;
  notifications: NotificationRecord[];
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onNavigate?: (link: string) => void;
}

function getTypeIcon(type: NotificationRecord['type']) {
  switch (type) {
    case 'delivery':
      return <Package className="h-4 w-4 text-[#0D8A6D] dark:text-[#35D6B0]" />;
    case 'maintenance':
      return <Wrench className="h-4 w-4 text-amber-600 dark:text-amber-400" />;
    case 'announcement':
      return <Megaphone className="h-4 w-4 text-[#101B2B] dark:text-[#35D6B0]" />;
    case 'membership':
      return <UserCheck className="h-4 w-4 text-[#0D8A6D] dark:text-[#35D6B0]" />;
    default:
      return <MessageSquare className="h-4 w-4 text-[#5B6B7D] dark:text-[#8B9AAA]" />;
  }
}

export const NotificationDrawer: React.FC<NotificationDrawerProps> = ({
  open,
  onClose,
  notifications,
  onMarkRead,
  onMarkAllRead,
  onNavigate,
}) => {
  if (!open) return null;

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs">
      <div
        role="dialog"
        aria-label="Notification center"
        className="h-full w-full max-w-md border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] flex flex-col"
      >
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Bell className="h-5 w-5 text-[#101B2B] dark:text-[#35D6B0]" />
            <h2 className="font-display text-base font-bold text-[#101B2B] dark:text-[#F4F6F8]">
              Notifications
            </h2>
            {unreadCount > 0 && (
              <span className="text-xs font-mono text-[#0D8A6D] dark:text-[#35D6B0]">
                {unreadCount} unread
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#0D8A6D] dark:text-[#35D6B0] hover:bg-slate-100 dark:hover:bg-slate-800 transition whitespace-nowrap shrink-0"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Mark all read
              </button>
            )}
            <button
              type="button"
              aria-label="Close notifications"
              onClick={onClose}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#5B6B7D] hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
          {notifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
              <Bell className="h-8 w-8 text-[#8B9AAA]" />
              <p className="mt-3 font-display text-sm font-semibold text-[#101B2B] dark:text-[#F4F6F8]">
                All caught up
              </p>
              <p className="mt-1 text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">
                Residence notices, FixIt updates, and parcel alerts appear here.
              </p>
            </div>
          ) : (
            notifications.map((item) => (
              <div
                key={item.id}
                className={`px-5 py-4 transition ${
                  item.read ? 'bg-transparent' : 'bg-[#35D6B0]/5 dark:bg-[#35D6B0]/10'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800">
                    {getTypeIcon(item.type)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-[#101B2B] dark:text-[#F4F6F8] truncate">
                        {item.title}
                      </p>
                      {!item.read && (
                        <button
                          type="button"
                          aria-label={`Mark ${item.title} as read`}
                          onClick={() => onMarkRead(item.id)}
                          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#0D8A6D] dark:text-[#35D6B0] hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#5B6B7D] dark:text-[#8B9AAA]">
                      {item.body}
                    </p>
                    <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-[#8B9AAA]">
                      <span className="capitalize">{item.type}</span>
                      {item.link && onNavigate && (
                        <button
                          type="button"
                          onClick={() => {
                            onMarkRead(item.id);
                            onNavigate(item.link!);
                            onClose();
                          }}
                          className="font-medium text-[#0D8A6D] dark:text-[#35D6B0] hover:underline"
                        >
                          Open
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
