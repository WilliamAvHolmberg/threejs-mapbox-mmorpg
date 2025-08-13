// Cookie-Based Auth Manager for Central Park PvP Test Client
// Implements email OTP flow with automatic cookie authentication

export interface User {
  id: string;
  email: string;
  playerName: string;
}

export class AuthManager {
  private static instance: AuthManager;
  private currentUser: User | null = null;
  private isInitialized = false;

  public static getInstance(): AuthManager {
    if (!AuthManager.instance) {
      AuthManager.instance = new AuthManager();
    }
    return AuthManager.instance;
  }

  // Initialize auth by checking if user is already authenticated via cookies
  public async initialize(): Promise<void> {
    if (this.isInitialized) return;

    console.log('🔐 Checking existing authentication...');
    
    try {
      const response = await fetch('/api/auth/me', {
        method: 'GET',
        credentials: 'include' // Send cookies automatically
      });

      if (response.ok) {
        const userData = await response.json();
        this.currentUser = {
          id: userData.id,
          email: userData.email,
          playerName: userData.playerName || this.generateShortPlayerName(userData.email)
        };
        console.log('✅ Already authenticated:', this.currentUser);
      } else {
        console.log('ℹ️ Not authenticated (no valid cookie)');
        this.currentUser = null;
      }
    } catch (error) {
      console.log('ℹ️ Auth check failed (likely not authenticated):', error);
      this.currentUser = null;
    }

    this.isInitialized = true;
  }

  // Send OTP to email
  public async sendOtp(email: string): Promise<{ success: boolean; error?: string }> {
    try {
      console.log(`📧 Sending OTP to: ${email}`);
      
      const response = await fetch('/api/auth/send-otp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email })
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `HTTP ${response.status}`);
      }

      console.log('✅ OTP sent successfully');
      return { success: true };

    } catch (error) {
      console.error('❌ Failed to send OTP:', error);
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Failed to send OTP' 
      };
    }
  }

  // Verify OTP and authenticate
  public async verifyOtp(email: string, otpCode: string): Promise<{ success: boolean; error?: string }> {
    try {
      console.log(`🔐 Verifying OTP for: ${email}`);
      
      const response = await fetch('/api/auth/verify-otp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, otpCode }),
        credentials: 'include' // Important: Include cookies for auth
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Invalid OTP code');
      }

      // OTP verification sets HTTP-only cookie automatically
      console.log('✅ OTP verified, cookie set by server');

      // Now fetch user info from /me endpoint
      const meResponse = await fetch('/api/auth/me', {
        method: 'GET',
        credentials: 'include'
      });

      if (meResponse.ok) {
        const userData = await meResponse.json();
        this.currentUser = {
          id: userData.id,
          email: userData.email,
          playerName: userData.playerName || this.generateShortPlayerName(userData.email)
        };
        console.log('✅ User info fetched:', this.currentUser);
        return { success: true };
      } else {
        throw new Error('Failed to fetch user info after authentication');
      }

    } catch (error) {
      console.error('❌ OTP verification failed:', error);
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Invalid OTP code' 
      };
    }
  }

  // Get current authenticated user
  public getCurrentUser(): User | null {
    return this.currentUser;
  }

  // Check if user is authenticated
  public isAuthenticated(): boolean {
    return this.currentUser !== null;
  }

  // Check if auth manager is initialized
  public isAuthInitialized(): boolean {
    return this.isInitialized;
  }

  // Logout (clears cookies on server)
  public async logout(): Promise<void> {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include'
      });
    } catch (error) {
      console.warn('Logout request failed:', error);
    }

    this.currentUser = null;
    console.log('👋 User logged out');
  }

  // Get default player name from email (max 20 chars for database)
  public getDefaultPlayerName(email: string): string {
    return this.generateShortPlayerName(email);
  }

  // Generate a short player name that fits in database (20 char limit)
  private generateShortPlayerName(email: string): string {
    const prefix = email.split('@')[0];
    
    // If already short enough, use as-is
    if (prefix.length <= 20) {
      return prefix;
    }
    
    // Truncate long email prefixes and add hash for uniqueness
    const truncated = prefix.substring(0, 15);
    const hash = this.simpleHash(email).toString(36).substring(0, 4);
    return `${truncated}_${hash}`;
  }

  // Simple hash function for email uniqueness
  private simpleHash(str: string): number {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32bit integer
    }
    return Math.abs(hash);
  }
}