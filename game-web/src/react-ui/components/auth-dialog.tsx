// Auth Dialog - Tailwind version
import { useEffect, useRef, useState } from 'react';
import { useAuthState, useOtpInput, useGameEmitter } from '../hooks';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

interface AuthDialogProps {
    isOpen: boolean;
    onClose: () => void;
}

export function AuthDialog({ isOpen, onClose }: AuthDialogProps) {
    const auth = useAuthState();
    const otp = useOtpInput();
    const emit = useGameEmitter();
    const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
    const [sentJoinRequest, setSentJoinRequest] = useState(false);

    useEffect(() => {
        if (auth.currentStep === 'otp' && inputRefs.current[otp.focusedIndex]) {
            inputRefs.current[otp.focusedIndex]?.focus();
        }
    }, [otp.focusedIndex, auth.currentStep]);

    useEffect(() => {
        if (auth.user && auth.currentStep === 'authenticated' && !sentJoinRequest) {
            setSentJoinRequest(true);
            // Small delay for dramatic effect
            setTimeout(() => {
                emit('join-game-request', { playerName: auth.user!.playerName });
                onClose();
            }, 1500);
        }
    }, [auth.user, auth.currentStep, emit, onClose]);

    const handleJoinBattle = () => {
        if (auth.user) {
            emit('join-game-request', { playerName: auth.user.playerName });
            onClose();
        }
    };

    // Loading State
    if (auth.currentStep === 'loading') {
        return (
            <Dialog open={isOpen} onOpenChange={onClose}>
                <DialogContent className="pointer-events-auto font-mono bg-gradient-to-br from-amber-900 to-amber-800 text-amber-100 w-full max-w-md min-h-[440px] rounded-2xl border-4 border-amber-600 p-8 text-center shadow-2xl flex flex-col gap-6" showCloseButton={false}>
                    <div className="flex flex-col items-center justify-start gap-2">
                        <DialogTitle className="text-3xl font-bold text-amber-200 text-shadow-lg">🔄 AWAKENING THE REALM</DialogTitle>
                        <DialogDescription className="text-amber-300 leading-relaxed">
                            Checking your warrior credentials...<br />
                            Please hold your position.
                        </DialogDescription>
                    </div>
                    <div className="flex w-full flex-1 flex-col items-stretch justify-center gap-6">
                        <div className="flex items-center justify-center">
                            <div className="text-4xl animate-spin">⚔️</div>
                        </div>
                    </div>
                    <div className="w-full space-y-4">
                        <Button className="w-full rounded-lg border-2 border-amber-600 bg-transparent py-3 text-amber-300 transition hover:bg-amber-600/20" onClick={onClose}>
                            Retreat for now
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>
        );
    }

    // Authenticated & Ready for Battle
    if (auth.currentStep === 'authenticated' && auth.user) {
        return (
            <Dialog open={isOpen} onOpenChange={onClose}>
                <DialogContent className="pointer-events-auto font-mono bg-gradient-to-br from-amber-900 to-amber-800 text-amber-100 w-full max-w-md min-h-[440px] rounded-2xl border-4 border-amber-600 p-8 text-center shadow-2xl flex flex-col gap-6" showCloseButton={false}>
                    <div className="flex flex-col items-center justify-start gap-2">
                        <DialogTitle className="text-3xl font-bold text-amber-200 text-shadow-lg">⚔️ WARRIOR VERIFIED ⚔️</DialogTitle>
                        <DialogDescription className="text-amber-300 leading-relaxed">
                            Welcome back to the battlefield!<br />
                            Your legend continues...
                        </DialogDescription>
                    </div>
                    <div className="flex w-full flex-1 flex-col items-stretch justify-center gap-6">
                        <div className="rounded-xl border-2 border-amber-600 bg-black/30 p-5 text-left text-base">
                            <div className="text-sm opacity-80 mb-3">Warrior Identity Confirmed:</div>
                            <div className="text-lg font-bold mb-2">👤 {auth.user.playerName}</div>
                            <div className="text-sm opacity-70">📧 {auth.user.email}</div>
                        </div>
                        <div className="text-green-400 text-base animate-pulse">🎮 Entering battlefield in moments...</div>
                    </div>
                    <div className="w-full space-y-4">
                        <Button className="w-full rounded-lg border-4 border-red-400 bg-gradient-to-br from-orange-600 to-red-500 py-4 text-lg font-bold text-white transition hover:from-orange-500 hover:to-red-400 disabled:cursor-not-allowed disabled:opacity-50 text-shadow" onClick={handleJoinBattle}>
                            🚀 ENTER BATTLE NOW! 🚀
                        </Button>
                        <Button className="w-full rounded-lg border-2 border-amber-600 bg-transparent py-3 text-amber-300 transition hover:bg-amber-600/20" onClick={auth.logout}>
                            🚪 Switch Warrior
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>
        );
    }

    // OTP Verification
    if (auth.currentStep === 'otp') {
        return (
            <Dialog open={isOpen} onOpenChange={onClose}>
                <DialogContent className="pointer-events-auto font-mono bg-gradient-to-br from-amber-900 to-amber-800 text-amber-100 w-full max-w-md min-h-[440px] rounded-2xl border-4 border-amber-600 p-8 text-center shadow-2xl flex flex-col gap-6" showCloseButton={false}>
                    <div className="flex flex-col items-center justify-start gap-2">
                        <DialogTitle className="text-3xl font-bold text-amber-200 text-shadow-lg">🛡️ VERIFY YOUR IDENTITY</DialogTitle>
                        <DialogDescription className="text-amber-300 leading-relaxed">
                            A mystical code has been sent to:<br />
                            <strong>{auth.currentEmail}</strong>
                        </DialogDescription>
                    </div>
                    <div className="flex w-full flex-1 flex-col items-stretch justify-center gap-6">
                        <div className="flex justify-center gap-2">
                            {otp.digits.map((digit, i) => (
                                <input
                                    key={i}
                                    ref={(el) => (inputRefs.current[i] = el)}
                                    type="text"
                                    maxLength={6}
                                    value={digit}
                                    onChange={(e) => otp.updateDigit(i, e.target.value)}
                                    onKeyDown={(e) => otp.handleKeyDown(i, e.key)}
                                    onPaste={(e) => {
                                        e.preventDefault();
                                        const pastedData = e.clipboardData.getData('text');
                                        otp.updateDigit(i, pastedData);
                                    }}
                                    className={cn(
                                        'h-12 w-12 rounded-lg border-2 border-amber-600 bg-black/70 text-center font-mono text-xl font-bold text-amber-200 outline-none focus:border-amber-200 focus:ring-2 focus:ring-amber-200/50',
                                        otp.focusedIndex === i && 'ring-2 ring-amber-200/50'
                                    )}
                                />
                            ))}
                        </div>
                    </div>
                    <div className="w-full space-y-4">
                        <Button
                            className="w-full rounded-lg border-4 border-red-400 bg-gradient-to-br from-orange-600 to-red-500 py-4 text-lg font-bold text-white transition hover:from-orange-500 hover:to-red-400 disabled:cursor-not-allowed disabled:opacity-50 text-shadow"
                            onClick={() => auth.verifyOtp(otp.getCode())}
                            disabled={!otp.isComplete || auth.isLoading}
                        >
                            {auth.isLoading ? '🔮 Verifying Magic...' : '✨ VERIFY & ENTER REALM ✨'}
                        </Button>
                        <Button className="w-full rounded-lg border-2 border-amber-600 bg-transparent py-3 text-amber-300 transition hover:bg-amber-600/20" onClick={auth.goBackToEmail}>
                            ← Change Email
                        </Button>
                        {auth.error && <div className="mt-1 rounded-lg border border-red-700/30 bg-red-900/20 p-3 text-sm text-red-400">{auth.error}</div>}
                    </div>
                </DialogContent>
            </Dialog>
        );
    }

    // Initial Email Entry
    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="pointer-events-auto font-mono bg-gradient-to-br from-amber-900 to-amber-800 text-amber-100 w-full max-w-md min-h-[440px] rounded-2xl border-4 border-amber-600 p-8 text-center shadow-2xl flex flex-col gap-6" showCloseButton={false}>
                <div className="flex flex-col items-center justify-start gap-2">
                    <DialogTitle className="text-3xl font-bold text-amber-200 text-shadow-lg">🏰 ENTER THE REALM</DialogTitle>
                    <DialogDescription className="text-amber-300 leading-relaxed">
                        Welcome, brave warrior!<br />
                        Enter your email to receive your sacred access code.
                    </DialogDescription>
                </div>
                <div className="flex w-full flex-1 flex-col items-stretch justify-center gap-6">
                    <Input
                        type="email"
                        placeholder="warrior@realm.com"
                        value={auth.currentEmail}
                        onChange={(e) => auth.setCurrentEmail(e.target.value)}
                        className="w-full rounded-lg border-2 border-amber-600 bg-black/70 px-4 py-3 font-mono text-lg text-amber-200 placeholder:text-amber-400/50 focus:border-amber-400 focus:ring-amber-400/50"
                        onKeyPress={(e) => e.key === 'Enter' && auth.sendOtp(auth.currentEmail)}
                    />
                </div>
                <div className="w-full space-y-4">
                    <Button
                        className="w-full rounded-lg border-4 border-blue-400 bg-gradient-to-br from-blue-600 to-blue-500 py-4 text-lg font-bold text-white transition hover:from-blue-500 hover:to-blue-400 disabled:cursor-not-allowed disabled:opacity-50 text-shadow"
                        onClick={() => auth.sendOtp(auth.currentEmail)}
                        disabled={!auth.currentEmail || auth.isLoading}
                    >
                        {auth.isLoading ? '🔮 Summoning Code...' : 'SEND MAGIC CODE'}
                    </Button>
                    {auth.error && <div className="mt-1 rounded-lg border border-red-700/30 bg-red-900/20 p-3 text-sm text-red-400">{auth.error}</div>}
                </div>
            </DialogContent>
        </Dialog>
    );
}
