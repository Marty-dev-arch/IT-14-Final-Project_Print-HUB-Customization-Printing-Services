import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAppStore } from '../context/AppStoreContext';

export function SignInPromptCard() {
  const { signInPromptOpen, closeSignInPrompt } = useAppStore();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (!signInPromptOpen) return;

    closeSignInPrompt();
    navigate('/login', {
      state: { returnTo: `${location.pathname}${location.search}${location.hash}` },
    });
  }, [signInPromptOpen, closeSignInPrompt, location.pathname, location.search, location.hash, navigate]);

  return null;
}
