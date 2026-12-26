import { usePrivy } from "@privy-io/react-auth";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { NotificationKind, NotificationSettings } from "~/lib/mail/kinds";
import type { NotificationSettingsResponse } from "~/routes/api.notifications.settings";

const ENDPOINT = "/api/notifications/settings";

/** お知らせメールの受信設定の取得と変更 */
export function useNotificationSettings() {
  const { user, authenticated, getAccessToken } = usePrivy();
  const queryClient = useQueryClient();
  const queryKey = ["notificationSettings", user?.id] as const;

  const request = async (init?: RequestInit) => {
    const token = await getAccessToken();
    const res = await fetch(ENDPOINT, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
    });
    if (!res.ok) throw new Error(`Request failed: ${res.status}`);
    return res.json();
  };

  const query = useQuery({
    queryKey,
    queryFn: (): Promise<NotificationSettingsResponse> => request(),
    enabled: authenticated && !!user,
  });

  const mutation = useMutation({
    mutationFn: (variables: {
      kind: NotificationKind;
      enabled: boolean;
    }): Promise<{ settings: NotificationSettings }> =>
      request({ method: "POST", body: JSON.stringify(variables) }),
    onSuccess: ({ settings }) => {
      queryClient.setQueryData<NotificationSettingsResponse>(
        queryKey,
        (current) => current && { ...current, settings },
      );
    },
  });

  return { query, mutation };
}
