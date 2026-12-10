import { useEffect, useState } from 'react';

/** Chrome/Edge/Android install prompt. Returns a function to show it, or null when unavailable. */
export function useInstallPrompt() {
  const [deferred, setDeferred] = useState(null);
  useEffect(() => {
    const onPrompt = (e) => {
      e.preventDefault();
      setDeferred(e);
    };
    const onInstalled = () => setDeferred(null);
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);
  if (!deferred) return null;
  return async () => {
    deferred.prompt();
    await deferred.userChoice;
    setDeferred(null);
  };
}
