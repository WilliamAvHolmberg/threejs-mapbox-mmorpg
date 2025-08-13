// React Hook for Authentication State
import { useState, useEffect } from 'react';
import { useGameEvent } from './use-game-event';
import { AuthManager } from '../../shared/auth/auth-manager';

interface User {
  email: string;
  playerName: string;
}

type AuthStep = 'loading' | 'email' | 'otp' | 'authenticated';

/**
 * Hook for authentication state and actions
 */
export function useAuthState() {
  const authStatusChanged = useGameEvent('auth-status-changed');
  const authError = useGameEvent('auth-error');
  
  const [currentStep, setCurrentStep] = useState<AuthStep>('loading');
  const [user, setUser] = useState<User | null>(null);
  const [error, setError] = useState<string>('');
  const [currentEmail, setCurrentEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  
  const authManager = AuthManager.getInstance();

  // Initialize auth state
  useEffect(() => {
    const initializeAuth = async () => {
      if (!authManager.isAuthInitialized()) {
        // Wait for auth to initialize
        setTimeout(() => {
          checkAuthStatus();
        }, 500);
      } else {
        checkAuthStatus();
      }
    };

    const checkAuthStatus = () => {
      if (authManager.isAuthenticated()) {
        const currentUser = authManager.getCurrentUser();
        setUser(currentUser);
        setCurrentStep('authenticated');
      } else {
        setCurrentStep('email');
      }
    };

    initializeAuth();
  }, []);

  // Listen to auth status changes from the game engine
  useEffect(() => {
    if (authStatusChanged) {
      setUser(authStatusChanged.user);
      setCurrentStep(authStatusChanged.isAuthenticated ? 'authenticated' : 'email');
    }
  }, [authStatusChanged]);

  // Listen to auth errors
  useEffect(() => {
    if (authError) {
      setError(authError.error);
      setIsLoading(false);
    }
  }, [authError]);

  // Actions
  const sendOtp = async (email: string) => {
    try {
      setIsLoading(true);
      setError('');
      setCurrentEmail(email);
      
      await authManager.sendOtp(email);
      setCurrentStep('otp');
    } catch (err) {
      setError(`Failed to send code: ${err}`);
    } finally {
      setIsLoading(false);
    }
  };

  const verifyOtp = async (code: string) => {
    try {
      setIsLoading(true);
      setError('');
      
      await authManager.verifyOtp(currentEmail, code);
      
      const currentUser = authManager.getCurrentUser();
      setUser(currentUser);
      setCurrentStep('authenticated');
    } catch (err) {
      setError(`Verification failed: ${err}`);
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    try {
      setIsLoading(true);
      
      await authManager.logout();
      
      setUser(null);
      setCurrentStep('email');
      setCurrentEmail('');
      setError('');
    } catch (err) {
      setError(`Logout failed: ${err}`);
    } finally {
      setIsLoading(false);
    }
  };

  const goBackToEmail = () => {
    setCurrentStep('email');
    setError('');
  };

  const clearError = () => {
    setError('');
  };

  return {
    // State
    currentStep,
    user,
    isAuthenticated: !!user,
    error,
    currentEmail,
    isLoading,
    
    // Actions
    sendOtp,
    verifyOtp,
    logout,
    goBackToEmail,
    clearError,
    setCurrentEmail
  };
}

/**
 * Hook for OTP input management with auto-focus and paste support
 */
export function useOtpInput() {
  const [digits, setDigits] = useState(['', '', '', '', '', '']);
  const [focusedIndex, setFocusedIndex] = useState(0);

  const updateDigit = (index: number, value: string) => {
    // Handle multiple characters (paste)
    if (value.length > 1) {
      const pastedDigits = value.slice(0, 6).split('');
      const newDigits = [...digits];
      
      for (let i = 0; i < pastedDigits.length && (index + i) < 6; i++) {
        if (/^[0-9]$/.test(pastedDigits[i])) {
          newDigits[index + i] = pastedDigits[i];
        }
      }
      
      setDigits(newDigits);
      
      // Focus the next empty field or the last field
      const nextEmptyIndex = newDigits.findIndex(d => d === '');
      setFocusedIndex(nextEmptyIndex === -1 ? 5 : Math.min(nextEmptyIndex, 5));
      return;
    }

    // Handle single character
    if (value === '' || /^[0-9]$/.test(value)) {
      const newDigits = [...digits];
      newDigits[index] = value;
      setDigits(newDigits);

      // Auto-focus next input if we added a digit
      if (value && index < 5) {
        setFocusedIndex(index + 1);
      }
    }
  };

  const handleKeyDown = (index: number, key: string) => {
    if (key === 'Backspace' && !digits[index] && index > 0) {
      // If current field is empty and backspace is pressed, go to previous field
      setFocusedIndex(index - 1);
    } else if (key === 'ArrowLeft' && index > 0) {
      setFocusedIndex(index - 1);
    } else if (key === 'ArrowRight' && index < 5) {
      setFocusedIndex(index + 1);
    }
  };

  const clear = () => {
    setDigits(['', '', '', '', '', '']);
    setFocusedIndex(0);
  };

  const getCode = () => {
    return digits.join('');
  };

  const isComplete = () => {
    return digits.every(digit => digit.length === 1);
  };

  return {
    digits,
    focusedIndex,
    updateDigit,
    handleKeyDown,
    clear,
    getCode,
    isComplete: isComplete(),
    setFocusedIndex
  };
}