import { useMemo } from "react";
import { ApiClient } from "./api";
import { useAuth } from "../state/auth/AuthProvider";

export function useApi() {
  const { state, logout } = useAuth();

  return useMemo(() => {
    return new ApiClient(state, () => {
      logout();
    });
  }, [state, logout]);
}

