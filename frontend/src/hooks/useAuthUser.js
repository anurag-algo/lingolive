import { useQuery } from "@tanstack/react-query";
import { getAuthUser } from "../lib/api";

export default function useAuthUser() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["authUser"],
    queryFn: getAuthUser,
    staleTime: 5 * 60 * 1000, // 5 minutes
    retry: false,
  });

  return {
    authUser: data?.user || null,
    isLoading,
    error,
  };
}
