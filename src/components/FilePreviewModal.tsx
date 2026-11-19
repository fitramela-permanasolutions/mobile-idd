import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  Image,
  Linking,
  Share,
  Alert,
  Platform,
  StatusBar as RNStatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { LiquidLogoLoader } from './LoadingScreen';
import { usePlatformStore } from '../store/usePlatformStore';

export interface PreviewFileTarget {
  title: string;
  url: string;
  fileSizeFormatted?: string;
  uploadedBy?: string;
  createdAt?: string;
  isImage?: boolean;
  serviceType?: string;
  fileId?: string | null;
}

interface FilePreviewModalProps {
  file: PreviewFileTarget | null;
  onClose: () => void;
}

type ViewerKind =
  | 'image'
  | 'video'
  | 'audio'
  | 'pdf'
  | 'office'
  | 'text'
  | 'google'
  | 'unsupported';

function detectViewerKind(file: PreviewFileTarget): ViewerKind {
  if (file.serviceType === 'google' && file.fileId) return 'google';
  const nameOrUrl = (file.title || file.url || '').split('?')[0];
  const ext = nameOrUrl.split('.').pop()?.toLowerCase() || '';
  if (file.isImage || ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'svg'].includes(ext)) {
    return 'image';
  }
  if (['mp4', 'mov', 'm4v', 'webm', 'mkv', 'avi'].includes(ext)) return 'video';
  if (['mp3', 'wav', 'm4a', 'ogg', 'aac'].includes(ext)) return 'audio';
  if (ext === 'pdf') return 'pdf';
  if (['doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx'].includes(ext)) return 'office';
  if (['txt', 'csv', 'json', 'log', 'md', 'xml'].includes(ext)) return 'text';
  return 'unsupported';
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    const Clipboard = require('expo-clipboard') as typeof import('expo-clipboard');
    if (Clipboard && typeof Clipboard.setStringAsync === 'function') {
      await Clipboard.setStringAsync(text);
      return true;
    }
  } catch {
    // fallback below
  }
  return false;
}

export const FilePreviewModal: React.FC<FilePreviewModalProps> = ({ file, onClose }) => {
  const insets = useSafeAreaInsets();
  const { settings } = usePlatformStore();
  const primaryColor = settings.primary_color || '#00628d';
  const [copied, setCopied] = useState(false);

  if (!file) return null;

  const kind = detectViewerKind(file);
  const viewerUrl =
    kind === 'google' && file.fileId
      ? `https://drive.google.com/file/d/${file.fileId}/preview`
      : file.url;

  const handleCopyUrl = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const ok = await copyTextToClipboard(file.url);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } else {
      Alert.alert('Tautan Berkas', file.url);
    }
  };

  const handleOpenInWeb = () => {
    Linking.openURL(file.url).catch(() => {
      Alert.alert('Gagal', 'Tidak dapat membuka tautan di browser.');
    });
  };

  const handleShare = async () => {
    try {
      await Share.share({
        title: file.title,
        message: `${file.title}\n${file.url}`,
        url: file.url,
      });
    } catch {
      // ignore cancel
    }
  };

  return (
    <Modal visible={Boolean(file)} animationType="slide" onRequestClose={onClose}>
      <View
        style={[
          styles.container,
          {
            backgroundColor: kind === 'video' || kind === 'image' ? '#0f172a' : '#f8fafc',
            paddingTop: Math.max(
              insets.top,
              Platform.OS === 'android' ? RNStatusBar.currentHeight || 24 : 0
            ),
          },
        ]}
      >
        {/* Top Header */}
        <View style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={onClose}>
            <Ionicons name="arrow-back" size={20} color="#0f172a" />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={styles.title} numberOfLines={1}>
              {file.title}
            </Text>
            <Text style={styles.subtitle} numberOfLines={1}>
              {[file.fileSizeFormatted, kind.toUpperCase(), file.uploadedBy]
                .filter(Boolean)
                .join(' • ')}
            </Text>
          </View>
          <TouchableOpacity style={styles.topIconBtn} onPress={handleOpenInWeb}>
            <Ionicons name="open-outline" size={20} color={primaryColor} />
          </TouchableOpacity>
        </View>

        {settings.prevent_screenshot ? (
          <View style={styles.antiSsBanner}>
            <Ionicons name="shield-checkmark" size={15} color="#b45309" />
            <Text style={styles.antiSsText}>
              Screenshot & rekam layar tidak diizinkan oleh admin
            </Text>
          </View>
        ) : null}

        {/* Adaptive Preview Body */}
        <View style={{ flex: 1 }}>
          {kind === 'image' ? (
            <ScrollView
              style={{ flex: 1, backgroundColor: '#0f172a' }}
              contentContainerStyle={{
                flexGrow: 1,
                justifyContent: 'center',
                alignItems: 'center',
              }}
              maximumZoomScale={4}
              minimumZoomScale={1}
              centerContent
            >
              <Image
                source={{ uri: viewerUrl }}
                style={{ width: '100%', height: '100%', minHeight: 420 }}
                resizeMode="contain"
              />
            </ScrollView>
          ) : kind === 'video' ? (
            <WebView
              source={{
                html: `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1"></head><body style="margin:0;padding:0;background:#000;display:flex;align-items:center;justify-content:center;height:100vh;"><video src="${viewerUrl}" controls autoplay playsinline style="width:100%;max-height:100vh;outline:none;"></video></body></html>`,
              }}
              style={{ flex: 1, backgroundColor: '#000000' }}
              allowsInlineMediaPlayback
              mediaPlaybackRequiresUserAction={false}
              allowsFullscreenVideo
              javaScriptEnabled
              startInLoadingState
              renderLoading={() => (
                <View style={[styles.loadingWrap, { backgroundColor: '#000000' }]}>
                  <LiquidLogoLoader message="Memuat video..." />
                </View>
              )}
            />
          ) : kind === 'audio' ? (
            <WebView
              source={{
                html: `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;padding:24px;background:#f8fafc;display:flex;flex-direction:column;align-items:center;justify-content:center;height:100vh;font-family:sans-serif;"><div style="font-weight:700;color:#0f172a;margin-bottom:16px;text-align:center;">${file.title.replace(/</g, '&lt;')}</div><audio src="${viewerUrl}" controls autoplay style="width:100%;max-width:420px;"></audio></body></html>`,
              }}
              style={{ flex: 1, backgroundColor: '#f8fafc' }}
              allowsInlineMediaPlayback
              mediaPlaybackRequiresUserAction={false}
              javaScriptEnabled
            />
          ) : kind === 'pdf' || kind === 'office' ? (
            <WebView
              source={{
                uri:
                  kind === 'pdf' && Platform.OS === 'ios'
                    ? viewerUrl
                    : `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(
                        viewerUrl
                      )}`,
              }}
              style={{ flex: 1 }}
              scalesPageToFit
              nestedScrollEnabled
              javaScriptEnabled
              domStorageEnabled
              startInLoadingState
              renderLoading={() => (
                <View style={styles.loadingWrap}>
                  <LiquidLogoLoader message="Memuat preview dokumen..." />
                </View>
              )}
            />
          ) : kind === 'text' || kind === 'google' ? (
            <WebView
              source={{ uri: viewerUrl }}
              style={{ flex: 1 }}
              scalesPageToFit
              nestedScrollEnabled
              javaScriptEnabled
              domStorageEnabled
              thirdPartyCookiesEnabled
              sharedCookiesEnabled
              startInLoadingState
              renderLoading={() => (
                <View style={styles.loadingWrap}>
                  <LiquidLogoLoader message="Memuat dokumen..." />
                </View>
              )}
            />
          ) : (
            <View style={styles.unsupportedWrap}>
              <Ionicons name="document-text-outline" size={56} color={primaryColor} />
              <Text style={styles.unsupportedTitle}>Preview langsung belum tersedia</Text>
              <Text style={styles.unsupportedDesc}>
                Gunakan tombol "Buka di Web" atau "Salin URL" di bawah untuk membuka berkas ini.
              </Text>
            </View>
          )}
        </View>

        {/* Bottom Action Toolbar: Copy URL, Open in Web, Share */}
        <View
          style={[
            styles.bottomBar,
            { paddingBottom: Math.max(insets.bottom, 10) },
          ]}
        >
          <TouchableOpacity style={styles.actionBtn} onPress={handleCopyUrl}>
            <Ionicons
              name={copied ? 'checkmark-circle' : 'copy-outline'}
              size={18}
              color={copied ? '#10b981' : '#334155'}
            />
            <Text style={[styles.actionBtnText, copied && { color: '#10b981' }]}>
              {copied ? 'URL Disalin!' : 'Salin URL'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionBtn, { backgroundColor: primaryColor, borderColor: primaryColor }]}
            onPress={handleOpenInWeb}
          >
            <Ionicons name="globe-outline" size={18} color="#ffffff" />
            <Text style={[styles.actionBtnText, { color: '#ffffff' }]}>Buka di Web</Text>
          </TouchableOpacity>

          {!settings.prevent_screenshot && (
            <TouchableOpacity style={styles.actionBtn} onPress={handleShare}>
              <Ionicons name="share-social-outline" size={18} color="#334155" />
              <Text style={styles.actionBtnText}>Bagikan</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    gap: 10,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a',
  },
  subtitle: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '600',
    marginTop: 1,
  },
  antiSsBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#fef3c7',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#fde68a',
  },
  antiSsText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    color: '#92400e',
  },
  loadingWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  unsupportedWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 28,
    backgroundColor: '#f8fafc',
  },
  unsupportedTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
    marginTop: 14,
    textAlign: 'center',
  },
  unsupportedDesc: {
    fontSize: 13,
    color: '#64748b',
    marginTop: 6,
    textAlign: 'center',
    lineHeight: 20,
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 14,
    paddingTop: 10,
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#f8fafc',
  },
  actionBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
});
