import { createContext, useContext } from 'react';

export const AuthContext = createContext(null);

// Gives any component the current user and the login, signup and logout functions
export function useAuth() {
  return useContext(AuthContext);
}