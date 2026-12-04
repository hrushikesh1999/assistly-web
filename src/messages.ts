import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import type { Message } from "./types";
import { readMessagePages } from "./history";
import { useWorkspaceApi } from "./workspaceApi";
export async function readMessages(
  id: string,
  customerToken?: string,
  after = 0,
  read = api,
): Promise<Message[]> {
  return readMessagePages(
    (cursor) =>
      read<Message[]>(
        `${customerToken ? "/chat" : ""}/conversations/${id}/messages?after=${cursor}`,
        customerToken ? { cache: "no-store" } : {},
        customerToken ? { customerToken } : "admin",
      ),
    after,
  );
}
export const messageHistoryKey = (id?: string, customerToken?: string) =>
  ["messages", customerToken ? "customer" : "admin", id] as const;

export function useMessages(
  id?: string,
  customerToken?: string,
  enabled = true,
) {
  const cache = useQueryClient();
  const workspaceApi = useWorkspaceApi();
  const key = messageHistoryKey(id, customerToken);
  return useQuery({
    queryKey: key,
    queryFn: async () => {
      const previous = cache.getQueryData<Message[]>(key) || [];
      const rows = await readMessages(
        id!,
        customerToken,
        previous.at(-1)?.sequence || 0,
        customerToken ? api : workspaceApi,
      );
      return [
        ...previous,
        ...rows.filter((r) => !previous.some((p) => p.sequence === r.sequence)),
      ];
    },
    enabled: !!id && enabled,
    refetchInterval: 5000,
    refetchIntervalInBackground: false,
  });
}
