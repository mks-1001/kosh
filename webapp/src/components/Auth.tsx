import React, { useEffect, useState } from 'react';

// Use standard vite env var
const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '813364687758-bjikjcl227jmga42t4rfucgqgdufpuep.apps.googleusercontent.com';
const SCOPES = 'https://www.googleapis.com/auth/drive.appdata';

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  // Hardcode dev-token to bypass auth entirely
  const token = 'dev-token';
  const logout = () => {};

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', backgroundColor: 'var(--bg-primary, #0f172a)', color: 'var(--text-primary, #f8fafc)' }}>
      {React.Children.map(children, child => {
        if (React.isValidElement(child)) {
          return React.cloneElement(child, { token, logout } as any);
        }
        return child;
      })}
    </div>
  );
};
