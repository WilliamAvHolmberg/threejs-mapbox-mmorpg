import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { EventBridge } from '../../shared/events/event-bridge';

type SkillName = 'Attack' | 'Strength' | 'Defence' | 'Fishing';

type SkillState = {
    level: number;
    xpIntoLevel: number; // XP progress within current level
    nextLevelXp: number; // Threshold for next level (MVP: level * 100)
    totalXp: number; // Cumulative for display only (client-side derived)
};

type StatsState = Record<SkillName, SkillState>;

type StatsContextValue = {
    playerId: string | null;
    skills: StatsState | null;
};


const StatsContext = createContext<StatsContextValue | undefined>(undefined);

export function StatsProvider({ children }: { children: React.ReactNode }) {
    const eventBridge = useMemo(() => EventBridge.getInstance(), []);
    const [playerId, setPlayerId] = useState<string | null>(null);
    const [skills, setSkills] = useState<StatsState | null>(null);
    console.log("skills", skills);

    // Fetch initial stats when joining game (after auth is confirmed)
    const fetchInitialStats = async () => {
        try {
            console.log('📊 Fetching initial player stats...');
            const response = await fetch('/api/Game/player', {
                method: 'GET',
                credentials: 'include', // Include cookies for auth
                headers: {
                    'Content-Type': 'application/json',
                },
            });

            if (response.ok) {
                const playerData = await response.json();
                console.log('✅ Initial stats loaded:', playerData);

                // Update skills with server data
                setSkills({
                    Attack: {
                        level: playerData.attackLevel || 1,
                        xpIntoLevel: playerData.attackXP || 0,
                        nextLevelXp: (playerData.attackLevel || 1) * 100,
                        totalXp: playerData.attackXP || 0,
                    },
                    Strength: {
                        level: playerData.strengthLevel || 1,
                        xpIntoLevel: playerData.strengthXP || 0,
                        nextLevelXp: (playerData.strengthLevel || 1) * 100,
                        totalXp: playerData.strengthXP || 0,
                    },
                    Defence: {
                        level: playerData.defenceLevel || 1,
                        xpIntoLevel: playerData.defenceXP || 0,
                        nextLevelXp: (playerData.defenceLevel || 1) * 100,
                        totalXp: playerData.defenceXP || 0,
                    },
                    Fishing: {
                        level: playerData.fishingLevel || 1,
                        xpIntoLevel: playerData.fishingXP || 0,
                        nextLevelXp: (playerData.fishingLevel || 1) * 100,
                        totalXp: playerData.fishingXP || 0,
                    },
                });

            } else {
                console.warn('⚠️ Failed to fetch initial stats:', response.statusText);
            }
        } catch (error) {
            console.error('❌ Error fetching initial stats:', error);
        }
    };

    // When joining game, remember playerId and fetch initial stats
    useEffect(() => {
        const unsubJoin = eventBridge.on('game-joined', (data) => {
            setPlayerId(data.playerId);


            // Fetch initial stats from server
            fetchInitialStats();
        });
        const unsubLeft = eventBridge.on('game-left', () => {
            setPlayerId(null);

        });
        return () => { unsubJoin(); unsubLeft(); };
    }, [eventBridge]);

    // XP Gained
    useEffect(() => {
        const unsubXp = eventBridge.on('xp-gained', (data) => {
            if (!playerId || data.playerId !== playerId) return;
            const skill = (data.skill as SkillName) ?? 'Strength';

            // Show toast notification
            toast.success(`+${data.amount} ${skill} XP`, {
                duration: 3000,
                style: {
                    background: '#8B4513',
                    color: '#FFE4B5',
                    border: '2px solid #CD853F',
                    fontWeight: 'bold'
                }
            });

            setSkills(prev => {
                if(!prev) return null;
                const current = prev![skill];
                const newTotalXp = current.totalXp + data.amount;

                // Calculate level and XP into level based on total XP
                let level = current.level;
                let totalXpForLevel = 0;
                while (totalXpForLevel + (level * 100) <= newTotalXp) {
                    totalXpForLevel += level * 100;
                    level++;
                }

                const xpIntoLevel = newTotalXp - totalXpForLevel;
                const nextLevelXp = level * 100;

                const updated: SkillState = {
                    level,
                    xpIntoLevel,
                    nextLevelXp,
                    totalXp: newTotalXp,
                };
                return { ...prev, [skill]: updated };
            });
        });
        return () => { unsubXp(); };
    }, [eventBridge, playerId]);

    // Level Up (authoritative)
    useEffect(() => {
        const unsubLevel = eventBridge.on('level-up', (data) => {
            if (!playerId || data.playerId !== playerId) return;
            const skill = (data.skill as SkillName) ?? 'Strength';

            // Show celebratory level up toast
            toast.success(`🎉 ${skill} Level Up! Now level ${data.level}`, {
                duration: 5000,
                style: {
                    background: 'linear-gradient(145deg, #DAA520, #FFD700)',
                    color: '#000',
                    border: '3px solid #FFD700',
                    fontWeight: 'bold',
                    fontSize: '14px'
                }
            });

            setSkills(prev => {
                if(!prev) return null;
                const lvl = Math.max(1, data.level);
                const updated: SkillState = {
                    level: lvl,
                    xpIntoLevel: 0,
                    nextLevelXp: lvl * 100,
                    totalXp: prev[skill]?.totalXp ?? 0,
                };
                return { ...prev, [skill]: updated };
            });
        });
        return () => { unsubLevel(); };
    }, [eventBridge, playerId]);

    const value: StatsContextValue = useMemo(() => ({
        playerId,
        skills,
    }), [playerId, skills]);

    return (
        <StatsContext.Provider value={value}>
            {children}
        </StatsContext.Provider>
    );
}

export function useStats() {
    const ctx = useContext(StatsContext);
    if (!ctx) throw new Error('useStats must be used within a StatsProvider');
    return ctx;
}


