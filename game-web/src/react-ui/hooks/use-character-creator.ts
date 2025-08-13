// 🎮 Character Creator Hook - Manages character customization state
// Integrates with game engine via event bridge

import { useState, useCallback, useEffect } from 'react';
import { EventBridge } from '../../shared/events/event-bridge';;
import { 
  backendToFrontendCharacterConfig, 
  frontendToBackendCharacterConfig,
  CharacterConfig,
  DEFAULT_CHARACTER_CONFIG 
} from '../../game-engine/graphics/character/character-types';

export interface CharacterCreatorState {
  currentConfig: CharacterConfig | null;
  isCreatorOpen: boolean;
  hasUnsavedChanges: boolean;
  isLoading: boolean;
  isSaving: boolean;
}

export function useCharacterCreator() {
  const [state, setState] = useState<CharacterCreatorState>({
    currentConfig: null,
    isCreatorOpen: false,
    hasUnsavedChanges: false,
    isLoading: false,
    isSaving: false
  });

  const eventBridge = EventBridge.getInstance();

  // Listen for current config from game engine
  useEffect(() => {
    console.log("hello?")
    const unsubscribe = eventBridge.onCharacterCreatorCurrentConfig((data) => {
      console.log('🎨 Received current character config from game engine:', data.config);
      
      if (data.config) {
        // Convert backend config to frontend format
        const frontendConfig = backendToFrontendCharacterConfig('current-player', data.config);
        setState(prev => ({
          ...prev,
          currentConfig: frontendConfig || null,
          isLoading: false
        }));
      } else {
        // // No config yet, use defaults
        // setState(prev => ({
        //   ...prev,
        //   currentConfig: DEFAULT_CHARACTER_CONFIG,
        //   isLoading: false
        // }));
      }
    });

    return unsubscribe;
  }, [eventBridge]);

  // 🎯 Open character creator and load current config
  const openCreator = useCallback(() => {
    setState(prev => ({
      ...prev,
      currentConfig: null,
      isCreatorOpen: true,
      isLoading: true
    }));
    
    // Request current character config from game engine
    eventBridge.emitCharacterCreatorOpenRequest({});
  }, [eventBridge]);

  // 🎯 Close character creator
  const closeCreator = (save: boolean) => {
    setState(prev => ({
      ...prev,
      isCreatorOpen: false,
      hasUnsavedChanges: false,
      isLoading: false,
      isSaving: false
    }));

    if (save && state.currentConfig) {
      applyCharacter(state.currentConfig);
    }
  }

  // 🎯 Update character config (preview mode)
  const updateCharacter = useCallback((config: CharacterConfig) => {
    setState(prev => ({
      ...prev,
      currentConfig: config,
      hasUnsavedChanges: true
    }));
  }, []);

  // 🎯 Apply character changes (save to backend via game engine)
  const applyCharacter = useCallback((config: CharacterConfig) => {
    setState(prev => ({
      ...prev,
      isSaving: true
    }));

    // Convert frontend config to backend format
    const backendConfig = frontendToBackendCharacterConfig(config);
    
    console.log('🎮 Saving character config to backend:', backendConfig);
    
    // Send save request to game engine
    eventBridge.emitCharacterCreatorSaveRequest({ config: backendConfig });
    
    // Optimistically update local state
    setState(prev => ({
      ...prev,
      currentConfig: config,
      hasUnsavedChanges: false,
      isCreatorOpen: false,
      isSaving: false
    }));
  }, [eventBridge]);

  // 🎯 Reset to default character
  const resetCharacter = useCallback(() => {
    setState(prev => ({
      ...prev,
      currentConfig: DEFAULT_CHARACTER_CONFIG,
      hasUnsavedChanges: true
    }));
  }, []);

  return {
    // State
    currentConfig: state.currentConfig,
    isCreatorOpen: state.isCreatorOpen,
    hasUnsavedChanges: state.hasUnsavedChanges,
    isLoading: state.isLoading,
    isSaving: state.isSaving,
    
    // Actions
    openCreator,
    closeCreator,
    updateCharacter,
    applyCharacter,
    resetCharacter
  };
}
