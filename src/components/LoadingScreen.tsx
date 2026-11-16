import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  Animated,
  Easing,
  Modal,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { SafeAreaView } from 'react-native-safe-area-context';
import { usePlatformStore } from '../store/usePlatformStore';

const FALLBACK_LOGO = require('../../assets/icon.png');
const BOX_SIZE = 156;
const WAVE_WIDTH = BOX_SIZE * 2;

interface LoadingScreenProps {
  message?: string;
}

export const LiquidLogoLoader: React.FC<LoadingScreenProps> = React.memo(
  ({ message = 'Memuat data...' }) => {
    const { settings } = usePlatformStore();
    const primaryColor = settings.primary_color || '#00628d';
    const [logoError, setLogoError] = useState(false);
    const [percent, setPercent] = useState(0);

    const fadeAnim = useRef(new Animated.Value(0)).current;
    const fillAnim = useRef(new Animated.Value(0)).current; // 0 -> 1
    const waveShift1 = useRef(new Animated.Value(0)).current;
    const waveShift2 = useRef(new Animated.Value(0)).current;

    useEffect(() => {
      setLogoError(false);
    }, [settings.site_logo_url]);

    useEffect(() => {
      const listenerId = fillAnim.addListener(({ value }) => {
        setPercent(Math.min(100, Math.max(0, Math.round(value * 100))));
      });

      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 260,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();

      // Continuous liquid fill 0% -> 100% cycle
      const fillLoop = Animated.loop(
        Animated.sequence([
          Animated.timing(fillAnim, {
            toValue: 1,
            duration: 2100,
            easing: Easing.inOut(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.delay(400),
          Animated.timing(fillAnim, {
            toValue: 0.15,
            duration: 500,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
        ])
      );

      // Horizontal wave crest motion (native driver)
      const waveLoop1 = Animated.loop(
        Animated.timing(waveShift1, {
          toValue: -BOX_SIZE,
          duration: 1600,
          easing: Easing.linear,
          useNativeDriver: true,
        })
      );

      const waveLoop2 = Animated.loop(
        Animated.timing(waveShift2, {
          toValue: BOX_SIZE,
          duration: 2200,
          easing: Easing.linear,
          useNativeDriver: true,
        })
      );

      fillLoop.start();
      waveLoop1.start();
      waveLoop2.start();

      return () => {
        fillAnim.removeListener(listenerId);
        fillLoop.stop();
        waveLoop1.stop();
        waveLoop2.stop();
      };
    }, [fadeAnim, fillAnim, waveShift1, waveShift2]);

    const logoSource =
      settings.site_logo_url && !logoError ? { uri: settings.site_logo_url } : FALLBACK_LOGO;

    // Translate liquid layer from bottom (+BOX_SIZE) up to full (0)
    const liquidTranslateY = fillAnim.interpolate({
      inputRange: [0, 1],
      outputRange: [BOX_SIZE, -12],
    });

    const waveTranslateX1 = waveShift1.interpolate({
      inputRange: [-BOX_SIZE, 0],
      outputRange: [-BOX_SIZE, 0],
    });

    const waveTranslateX2 = waveShift2.interpolate({
      inputRange: [0, BOX_SIZE],
      outputRange: [-BOX_SIZE, 0],
    });

    return (
      <Animated.View style={[styles.loaderWrapper, { opacity: fadeAnim }]}>
        <View style={[styles.liquidFrame, { borderColor: `${primaryColor}33`, shadowColor: primaryColor }]}>
          {/* Base dim logo silhouette */}
          <Image
            source={logoSource}
            style={[styles.logoBase, { opacity: 0.22 }]}
            resizeMode="contain"
            onError={() => setLogoError(true)}
          />

          {/* Rising liquid wave layer */}
          <Animated.View
            style={[
              styles.liquidLayer,
              {
                transform: [{ translateY: liquidTranslateY }],
              },
            ]}
          >
            {/* Back translucent wave */}
            <Animated.View
              style={[
                styles.waveSvgWrap,
                { transform: [{ translateX: waveTranslateX2 }] },
              ]}
            >
              <Svg width={WAVE_WIDTH} height={24} viewBox={`0 0 ${WAVE_WIDTH} 24`}>
                <Path
                  d={`M0 12 Q ${BOX_SIZE * 0.25} 2, ${BOX_SIZE * 0.5} 12 T ${BOX_SIZE} 12 T ${BOX_SIZE * 1.5} 12 T ${WAVE_WIDTH} 12 L ${WAVE_WIDTH} 24 L 0 24 Z`}
                  fill={`${primaryColor}55`}
                />
              </Svg>
            </Animated.View>

            {/* Front wave + solid liquid body */}
            <Animated.View
              style={[
                styles.waveSvgWrap,
                { transform: [{ translateX: waveTranslateX1 }] },
              ]}
            >
              <Svg width={WAVE_WIDTH} height={24} viewBox={`0 0 ${WAVE_WIDTH} 24`}>
                <Path
                  d={`M0 12 Q ${BOX_SIZE * 0.25} 22, ${BOX_SIZE * 0.5} 12 T ${BOX_SIZE} 12 T ${BOX_SIZE * 1.5} 12 T ${WAVE_WIDTH} 12 L ${WAVE_WIDTH} 24 L 0 24 Z`}
                  fill={`${primaryColor}88`}
                />
              </Svg>
            </Animated.View>

            <View style={[styles.liquidBody, { backgroundColor: `${primaryColor}88` }]} />
          </Animated.View>

          {/* Crisp foreground logo badge */}
          <View style={styles.logoOverlayBadge}>
            <Image
              source={logoSource}
              style={styles.logoForeground}
              resizeMode="contain"
              onError={() => setLogoError(true)}
            />
          </View>
        </View>

        <View style={styles.footer}>
          <Text style={styles.appTitle}>{settings.app_title}</Text>
          <View style={styles.progressTrack}>
            <Animated.View
              style={[
                styles.progressFillBar,
                {
                  backgroundColor: primaryColor,
                  transform: [{ scaleX: fillAnim }],
                },
              ]}
            />
          </View>
          <Text style={[styles.statusText, { color: primaryColor }]}>
            {message} ({percent}%)
          </Text>
          {settings.footer_copyright_text ? (
            <Text style={styles.copyright}>{settings.footer_copyright_text}</Text>
          ) : null}
        </View>
      </Animated.View>
    );
  }
);

export const LoadingScreen: React.FC<LoadingScreenProps> = React.memo(({ message }) => {
  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom', 'left', 'right']}>
      <LiquidLogoLoader message={message || 'Menyiapkan ruang kerja...'} />
    </SafeAreaView>
  );
});

export const LiquidLoadingOverlay: React.FC<{ visible: boolean; message?: string }> = React.memo(
  ({ visible, message }) => {
    if (!visible) return null;
    return (
      <Modal visible={visible} transparent animationType="fade">
        <View style={styles.overlayBackdrop}>
          <View style={styles.overlayCard}>
            <LiquidLogoLoader message={message || 'Memproses permintaan...'} />
          </View>
        </View>
      </Modal>
    );
  }
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 28,
  },
  loaderWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  liquidFrame: {
    width: BOX_SIZE,
    height: BOX_SIZE,
    borderRadius: 34,
    backgroundColor: '#f8fafc',
    borderWidth: 2,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.16,
    shadowRadius: 20,
    elevation: 6,
  },
  logoBase: {
    width: 110,
    height: 76,
    position: 'absolute',
  },
  liquidLayer: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: BOX_SIZE + 24,
  },
  waveSvgWrap: {
    width: WAVE_WIDTH,
    height: 24,
    position: 'absolute',
    top: 0,
    left: 0,
  },
  liquidBody: {
    position: 'absolute',
    top: 22,
    left: 0,
    right: 0,
    bottom: 0,
  },
  logoOverlayBadge: {
    width: 112,
    height: 74,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.9)',
    padding: 10,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  },
  logoForeground: {
    width: '100%',
    height: '100%',
  },
  footer: {
    marginTop: 24,
    alignItems: 'center',
    width: 240,
  },
  appTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.3,
    textAlign: 'center',
  },
  progressTrack: {
    width: 160,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#e2e8f0',
    overflow: 'hidden',
    marginTop: 12,
    marginBottom: 8,
  },
  progressFillBar: {
    width: '100%',
    height: '100%',
    borderRadius: 2,
  },
  statusText: {
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
  copyright: {
    marginTop: 10,
    fontSize: 11,
    color: '#94a3b8',
    fontWeight: '500',
  },
  overlayBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.52)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  overlayCard: {
    backgroundColor: '#ffffff',
    borderRadius: 26,
    paddingHorizontal: 28,
    paddingVertical: 28,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.22,
    shadowRadius: 24,
    elevation: 10,
  },
});
