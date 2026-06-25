import React, { useEffect, useState } from 'react';
import { Landing } from './Landing';
import { Dashboard } from './Dashboard';
import { TransferCoins } from './TransferCoins';
import { Leaderboard } from './Leaderboard';
import { Payment } from './Payment';
import { Profile } from './Profile';

export type View = 'landing' | 'dashboard' | 'transfer' | 'leaderboard' | 'payment' | 'profile';

export interface User {
  id: number;
  email: string;
  credits: number;
  name?: string | null;
  college?: string | null;
  branch?: string | null;
  grad_year?: number | null;
}

function saveToken(t: string | null) {
  if (t) window.localStorage.setItem('ia_token', t);
  else window.localStorage.removeItem('ia_token');
}

export const App: React.FC = () => {
  const [view, setView] = useState<View>('landing');
  const [token, setTokenState] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);

  const setToken = (t: string | null) => { setTokenState(t); saveToken(t); };

  useEffect(() => {
    const saved = window.localStorage.getItem('ia_token');
    if (saved) setTokenState(saved);
  }, []);

  const sharedProps = { token, setToken, user, setUser, setView };

  return (
    <div className="min-h-screen" style={{ background: '#060812', color: 'white' }}>
      {view === 'landing' && <Landing {...sharedProps} onGetStarted={() => setView('dashboard')} />}
      {view === 'dashboard' && <Dashboard {...sharedProps} />}
      {view === 'transfer' && <TransferCoins {...sharedProps} />}
      {view === 'leaderboard' && <Leaderboard {...sharedProps} />}
      {view === 'payment' && <Payment {...sharedProps} />}
      {view === 'profile' && <Profile {...sharedProps} />}
    </div>
  );
};
