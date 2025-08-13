// 🎮 Classic RuneScape-Style Character Creator
// Uses existing character types and builder system!

import { useState, useEffect } from 'react';
import { 
  SkinTone, 
  HairStyle, 
  CharacterConfig 
} from '../../game-engine/graphics/character/character-types';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';


// Character preview styles for the HTML voxel representation
const styles = {
  characterPreview: {
    position: 'relative' as const,
    width: '200px',
    height: '300px',
    margin: '0 auto',
    filter: 'drop-shadow(2px 2px 4px rgba(0,0,0,0.5))'
  },
  // Character part styles based on character-builder.ts proportions
  voxelPart: {
    position: 'absolute' as const,
    border: '1px solid rgba(0,0,0,0.3)',
    boxShadow: '2px 2px 4px rgba(0,0,0,0.3), inset 1px 1px 2px rgba(255,255,255,0.2)',
    imageRendering: 'pixelated' as const
  },
  // Head: 4x4x4 voxels at Z=10 (top)
  head: {
    width: '48px',
    height: '48px',
    left: '50%',
    top: '10px',
    transform: 'translateX(-50%)',
    borderRadius: '2px'
  },
  // Hair: positioned on head, varies by style
  hair: {
    position: 'absolute' as const,
    left: '50%',
    top: '-18px',
    transform: 'translateX(-50%)',
    borderRadius: '2px'
  },
  hairShort: { width: '50px', height: '24px' },
  hairLong: { width: '54px', height: '36px' },
  hairCurly: { width: '60px', height: '30px' },
  // Face features
  faceFeatures: {
    position: 'absolute' as const,
    width: '100%',
    height: '100%',
    pointerEvents: 'none' as const
  },
  eye: {
    position: 'absolute' as const,
    width: '6px',
    height: '6px',
    backgroundColor: '#000',
    borderRadius: '1px',
    top: '14px'
  },
  leftEye: { left: '12px' },
  rightEye: { right: '12px' },
  smile: {
    position: 'absolute' as const,
    width: '18px',
    height: '3px',
    backgroundColor: '#000',
    borderRadius: '1px',
    bottom: '12px',
    left: '50%',
    transform: 'translateX(-50%)'
  },
  // Body: 4x2x6 voxels at Z=4 (center)
  body: {
    width: '48px',
    height: '72px',
    left: '50%',
    top: '68px',
    transform: 'translateX(-50%)',
    borderRadius: '2px'
  },
  // Neck: 2x2x1 voxels above body
  neck: {
    position: 'absolute' as const,
    width: '24px',
    height: '12px',
    left: '50%',
    top: '-6px',
    transform: 'translateX(-50%)',
    borderRadius: '1px'
  },
  // Arms: 2x2x3 voxels on sides at Z=4
  arm: {
    width: '24px',
    height: '36px',
    top: '72px',
    borderRadius: '2px'
  },
  leftArm: { left: '40px' },
  rightArm: { right: '40px' },
  // Arm segments
  upperArm: {
    position: 'absolute' as const,
    width: '100%',
    height: '18px',
    top: '0px',
    borderRadius: '2px'
  },
  lowerArm: {
    position: 'absolute' as const,
    width: '100%',
    height: '18px',
    top: '18px',
    borderRadius: '2px'
  },
  hand: {
    position: 'absolute' as const,
    width: '18px',
    height: '18px',
    top: '36px',
    left: '3px',
    borderRadius: '2px'
  },
  // Legs: 2x2x3 voxels at bottom Z=-2
  leg: {
    width: '24px',
    height: '36px',
    top: '148px',
    borderRadius: '2px'
  },
  leftLeg: { left: '76px' },
  rightLeg: { right: '76px' },
  // Leg segments  
  upperLeg: {
    position: 'absolute' as const,
    width: '100%',
    height: '18px',
    top: '0px',
    borderRadius: '2px'
  },
  lowerLeg: {
    position: 'absolute' as const,
    width: '100%',
    height: '18px',
    top: '18px',
    borderRadius: '2px'
  },
  boot: {
    position: 'absolute' as const,
    width: '24px',
    height: '12px',
    top: '36px',
    backgroundColor: '#654321',
    borderRadius: '2px'
  },
};
interface CharacterCreatorProps {
  isOpen: boolean;
  config: CharacterConfig;
  setConfig: (config: CharacterConfig) => void;
  onCharacterChange?: (config: CharacterConfig) => void;
  onClose: (save: boolean) => void;
}

export function CharacterCreator({ isOpen, config, setConfig, onCharacterChange, onClose }: CharacterCreatorProps) {
  // 📱 Mobile detection hook
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth <= 768);
    };
    
    checkMobile();
    window.addEventListener('resize', checkMobile);
    
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // 🎨 Color options for each category
  const skinTones = [
    { name: 'Light', value: SkinTone.LIGHT },
    { name: 'Medium', value: SkinTone.MEDIUM },
    { name: 'Dark', value: SkinTone.DARK },
    { name: 'Darker', value: SkinTone.DARKER }
  ];

  const hairStyles = [
    { name: 'Bald', value: HairStyle.BALD },
    { name: 'Short', value: HairStyle.SHORT },
    { name: 'Long', value: HairStyle.LONG },
    { name: 'Curly', value: HairStyle.CURLY }
  ];

  const hairColors = [
    { name: 'Brown', value: '#8B4513' },
    { name: 'Black', value: '#2F1B14' },
    { name: 'Blonde', value: '#DAA520' },
    { name: 'Red', value: '#B22222' },
    { name: 'White', value: '#F5F5DC' },
    { name: 'Grey', value: '#808080' }
  ];

  const shirtColors = [
    { name: 'Blue', value: '#4169E1' },
    { name: 'Red', value: '#DC143C' },
    { name: 'Green', value: '#228B22' },
    { name: 'Yellow', value: '#FFD700' },
    { name: 'Purple', value: '#8A2BE2' },
    { name: 'White', value: '#F8F8FF' },
    { name: 'Black', value: '#2F2F2F' },
    { name: 'Orange', value: '#FF4500' }
  ];

  const pantsColors = [
    { name: 'Brown', value: '#654321' },
    { name: 'Blue', value: '#191970' },
    { name: 'Black', value: '#2F2F2F' },
    { name: 'Green', value: '#006400' },
    { name: 'Grey', value: '#696969' },
    { name: 'Red', value: '#8B0000' }
  ];

  // 🎯 Update character config and notify parent
  const updateConfig = (updates: Partial<CharacterConfig['appearance']>) => {
    
    const newConfig = {
      ...config,
      appearance: {
        ...config.appearance,
        ...updates
      }
    };

    setConfig(newConfig);
    onCharacterChange?.(newConfig);
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose(false)}>
      <DialogContent className="pointer-events-auto font-mono bg-gradient-to-br from-amber-900 via-amber-800 to-amber-900 text-amber-100 w-full !max-w-[min(90vw,1200px)] max-h-[min(90vh,800px)] h-[min(85vh,750px)] rounded-2xl border-4 border-amber-600 p-6 shadow-2xl flex flex-col gap-4 sm:!max-w-[min(90vw,1200px)]" showCloseButton={false}>
        <div className="flex flex-col items-center justify-start gap-2">
          <DialogTitle className={`text-center font-bold text-amber-200 text-shadow-lg ${isMobile ? 'text-2xl' : 'text-3xl'}`}>
            ⚔️ Character Creator ⚔️
          </DialogTitle>
          <DialogDescription className="text-amber-300 text-center leading-relaxed">
            Customize your warrior's appearance for battle!
          </DialogDescription>
        </div>

        {/* Single Column Layout */}
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto">
          {/* Character Preview Panel */}
          <div className="rounded-md border-2 border-amber-700 bg-black/30 p-4">
            <div className="mb-3 text-center text-[14px] font-bold text-amber-400 text-shadow">🎨 Preview</div>
            <div className="flex justify-center">
              <CharacterPreview config={config}/>
            </div>
          </div>

          {/* Combined Controls Panel */}
          <div className="flex flex-1 gap-6">
            {/* Appearance Section */}
            <div className="flex-1 rounded-md border-2 border-amber-700 bg-black/30 p-5">
              <div className="mb-4 text-[15px] font-bold text-amber-400 text-shadow">👤 Appearance</div>

              <Selector
                label="Skin Tone"
                options={skinTones}
                currentValue={config.appearance.skinTone}
                onChange={(value) => updateConfig({ skinTone: value })}
              />

              <Selector
                label="Hair Style"
                options={hairStyles}
                currentValue={config.appearance.hairStyle}
                onChange={(value) => updateConfig({ hairStyle: value })}
              />

              {config.appearance.hairStyle !== HairStyle.BALD && (
                <Selector
                  label="Hair Color"
                  options={hairColors}
                  currentValue={config.appearance.hairColor}
                  onChange={(value) => updateConfig({ hairColor: value })}
                  showColor
                />
              )}
            </div>

            {/* Clothing Section */}
            <div className="flex-1 rounded-md border-2 border-amber-700 bg-black/30 p-5">
              <div className="mb-4 text-[15px] font-bold text-amber-400 text-shadow">👕 Clothing</div>

              <Selector
                label="Shirt Color"
                options={shirtColors}
                currentValue={config.appearance.shirtColor}
                onChange={(value) => updateConfig({ shirtColor: value })}
                showColor
              />

              <Selector
                label="Pants Color"
                options={pantsColors}
                currentValue={config.appearance.pantsColor}
                onChange={(value) => updateConfig({ pantsColor: value })}
                showColor
              />
            </div>
          </div>
        </div>

        {/* Footer Buttons */}
        <div className="flex justify-between gap-4 border-t-2 border-amber-600 pt-3">
          <Button
            className="border-2 border-red-400 bg-gradient-to-br from-red-600 to-red-500 py-2 text-[12px] font-bold text-white transition hover:from-red-500 hover:to-red-400 text-shadow"
            onClick={() => onClose(false)}
          >
            ✖ Cancel
          </Button>

          <Button
            className="border-2 border-green-400 bg-gradient-to-br from-green-600 to-green-500 py-2 text-[12px] font-bold text-white transition hover:from-green-500 hover:to-green-400 text-shadow"
            onClick={() => onClose(true)}
          >
            ✓ Apply & Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// 🎨 Character Preview Component - HTML Voxel Representation
function CharacterPreview({ config }: { config: CharacterConfig; }) {
  const { appearance } = config;
  
  // Scale factor for dialog layout - increased for both height and width
  const scale = 0.7;

  // Helper to get hair style dimensions and positioning
  const getHairStyle = () => {
    switch (appearance.hairStyle) {
      case HairStyle.SHORT:
        return { ...styles.hairShort, backgroundColor: appearance.hairColor };
      case HairStyle.LONG:
        return { ...styles.hairLong, backgroundColor: appearance.hairColor };
      case HairStyle.CURLY:
        return { ...styles.hairCurly, backgroundColor: appearance.hairColor };
      default:
        return null;
    }
  };

  const hairStyle = getHairStyle();

  return (
    <div style={{
      ...styles.characterPreview,
      width: `${200 * scale}px`,
      height: `${300 * scale}px`,
      transform: `scale(${scale})`,
      transformOrigin: 'center center'
    }}>
      {/* Head */}
      <div style={{
        ...styles.voxelPart,
        ...styles.head,
        backgroundColor: appearance.skinTone
      }}>
        {/* Hair (if not bald) */}
        {hairStyle && (
          <div style={{
            ...styles.voxelPart,
            ...styles.hair,
            ...hairStyle
          }} />
        )}
        
        {/* Face Features */}
        <div style={styles.faceFeatures}>
          <div style={{ ...styles.eye, ...styles.leftEye }} />
          <div style={{ ...styles.eye, ...styles.rightEye }} />
          <div style={styles.smile} />
        </div>
      </div>

      {/* Body */}
      <div style={{
        ...styles.voxelPart,
        ...styles.body,
        backgroundColor: appearance.shirtColor
      }}>
        {/* Neck */}
        <div style={{
          ...styles.voxelPart,
          ...styles.neck,
          backgroundColor: appearance.skinTone
        }} />
      </div>

      {/* Left Arm */}
      <div style={{
        ...styles.voxelPart,
        ...styles.arm,
        ...styles.leftArm
      }}>
        {/* Upper arm (shirt) */}
        <div style={{
          ...styles.voxelPart,
          ...styles.upperArm,
          backgroundColor: appearance.shirtColor
        }} />
        {/* Lower arm (skin) */}
        <div style={{
          ...styles.voxelPart,
          ...styles.lowerArm,
          backgroundColor: appearance.skinTone
        }} />
        {/* Hand */}
        <div style={{
          ...styles.voxelPart,
          ...styles.hand,
          backgroundColor: appearance.skinTone
        }} />
      </div>

      {/* Right Arm */}
      <div style={{
        ...styles.voxelPart,
        ...styles.arm,
        ...styles.rightArm
      }}>
        {/* Upper arm (shirt) */}
        <div style={{
          ...styles.voxelPart,
          ...styles.upperArm,
          backgroundColor: appearance.shirtColor
        }} />
        {/* Lower arm (skin) */}
        <div style={{
          ...styles.voxelPart,
          ...styles.lowerArm,
          backgroundColor: appearance.skinTone
        }} />
        {/* Hand */}
        <div style={{
          ...styles.voxelPart,
          ...styles.hand,
          backgroundColor: appearance.skinTone
        }} />
      </div>

      {/* Left Leg */}
      <div style={{
        ...styles.voxelPart,
        ...styles.leg,
        ...styles.leftLeg
      }}>
        {/* Upper leg (pants) */}
        <div style={{
          ...styles.voxelPart,
          ...styles.upperLeg,
          backgroundColor: appearance.pantsColor
        }} />
        {/* Lower leg (pants) */}
        <div style={{
          ...styles.voxelPart,
          ...styles.lowerLeg,
          backgroundColor: appearance.pantsColor
        }} />
        {/* Boot */}
        <div style={{
          ...styles.voxelPart,
          ...styles.boot
        }} />
      </div>

      {/* Right Leg */}
      <div style={{
        ...styles.voxelPart,
        ...styles.leg,
        ...styles.rightLeg
      }}>
        {/* Upper leg (pants) */}
        <div style={{
          ...styles.voxelPart,
          ...styles.upperLeg,
          backgroundColor: appearance.pantsColor
        }} />
        {/* Lower leg (pants) */}
        <div style={{
          ...styles.voxelPart,
          ...styles.lowerLeg,
          backgroundColor: appearance.pantsColor
        }} />
        {/* Boot */}
        <div style={{
          ...styles.voxelPart,
          ...styles.boot
        }} />
      </div>
    </div>
  );
}


const Selector = <T extends string | number>({ 
  label, 
  options, 
  currentValue, 
  onChange,
  showColor = false 
}: {
  label: string;
  options: { name: string; value: T }[];
  currentValue: T;
  onChange: (value: T) => void;
  showColor?: boolean;
}) => {
  const currentIndex = options.findIndex(opt => opt.value === currentValue);
  const currentOption = options[currentIndex];

  const goToPrevious = () => {
    const newIndex = currentIndex > 0 ? currentIndex - 1 : options.length - 1;
    onChange(options[newIndex].value);
  };

  const goToNext = () => {
    const newIndex = currentIndex < options.length - 1 ? currentIndex + 1 : 0;
    onChange(options[newIndex].value);
  };

  return (
    <div className="mb-2 flex items-center justify-between">
      <div className="text-[12px] text-amber-300">{label}:</div>
      <div className="flex items-center gap-2">
        <button
          className="flex h-[30px] w-[30px] select-none items-center justify-center rounded border-2 border-amber-400 bg-amber-900 text-[14px] font-bold text-amber-100 hover:bg-amber-800 transition-colors"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            goToPrevious();
          }}
        >
          ◀
        </button>
        <div className="min-w-[130px] rounded border border-amber-700 bg-black/50 px-4 py-1.5 text-center text-[12px] font-bold text-amber-200">
          {currentOption?.name || 'Unknown'}
          {showColor && (
            <span 
              className="ml-2 inline-block h-[18px] w-[18px] rounded-full border border-amber-400" 
              style={{ backgroundColor: currentOption?.value as string }}
            />
          )}
        </div>
        <button
          className="flex h-[30px] w-[30px] select-none items-center justify-center rounded border-2 border-amber-400 bg-amber-900 text-[14px] font-bold text-amber-100 hover:bg-amber-800 transition-colors"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            goToNext();
          }}
        >
          ▶
        </button>
      </div>
    </div>
  );
};