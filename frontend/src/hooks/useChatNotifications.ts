import { useCallback, useEffect, useState } from "react";
import { RoomChatMessage } from "../services/listenTogether";

export function useChatNotifications(myId: string, isChatTabActive: boolean) {
  const [permission, setPermission] = useState<NotificationPermission>(() =>
    typeof window !== "undefined" && "Notification" in window ? Notification.permission : "default"
  );
  const [toastMsg, setToastMsg] = useState<RoomChatMessage | null>(null);

  const requestPermission = useCallback(async () => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    try {
      const result = await Notification.requestPermission();
      setPermission(result);
    } catch {
      // Ignore permission prompt errors.
    }
  }, []);

  const notifyIncoming = useCallback(
    (msg: RoomChatMessage) => {
      if (msg.senderId === myId) return;

      // In-app toast when user isn't currently looking at the Chat tab
      if (!isChatTabActive || document.hidden) {
        setToastMsg(msg);
      }

      // System Browser Notification when tab is minimized/hidden
      if (
        document.hidden &&
        typeof window !== "undefined" &&
        "Notification" in window &&
        Notification.permission === "granted"
      ) {
        try {
          new Notification(`Melodra · ${msg.senderName}`, {
            body: msg.text.slice(0, 120),
            tag: `melodra-chat-${msg.senderId}`,
          });
        } catch {
          // Ignore browsers requiring SW for notifications.
        }
      }
    },
    [isChatTabActive, myId]
  );

  useEffect(() => {
    if (!toastMsg) return;
    const t = window.setTimeout(() => setToastMsg(null), 4200);
    return () => window.clearTimeout(t);
  }, [toastMsg]);

  const dismissToast = useCallback(() => setToastMsg(null), []);

  return { permission, requestPermission, notifyIncoming, toastMsg, dismissToast };
}
