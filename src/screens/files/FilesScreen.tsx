import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  SafeAreaView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Alert,
  Image,
  Linking,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { Header } from '../../components/Header';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { EmptyState } from '../../components/EmptyState';
import { api, getCurrentBaseUrl } from '../../api/client';
import { usePlatformStore } from '../../store/usePlatformStore';
import { DocumentFile } from '../../types/index';
import { formatDate } from '../../utils/formatDate';
import { Ionicons } from '@expo/vector-icons';

export const FilesScreen = () => {
  const [files, setFiles] = useState<DocumentFile[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  const { settings } = usePlatformStore();
  const primaryColor = settings.primary_color || '#00628d';

  const fetchFiles = async () => {
    try {
      const response: any = await api.getFiles();
      if (response?.data) {
        setFiles(response.data);
      }
    } catch {
      // Continue
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchFiles();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    fetchFiles();
  };

  const handlePickAndUpload = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        copyToCacheDirectory: true,
        type: '*/*',
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const fileAsset = result.assets[0];
        setIsUploading(true);

        const formData = new FormData();
        formData.append('file', {
          uri: fileAsset.uri,
          name: fileAsset.name,
          type: fileAsset.mimeType || 'application/octet-stream',
        } as any);
        formData.append('description', `Uploaded via ${settings.app_title} Mobile`);

        const uploadRes: any = await api.uploadFile(formData);
        const storageLabel =
          uploadRes?.data?.service_type === 'google' ? 'Google Drive' : 'Server Penyimpanan';
        Alert.alert('Sukses', `File berhasil diunggah ke ${storageLabel}.`);
        await fetchFiles();
      }
    } catch (err: any) {
      Alert.alert('Gagal Mengunggah', err.message || 'Terjadi kesalahan saat mengunggah file.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleOpenFile = async (item: DocumentFile) => {
    try {
      if (item.service_type === 'google' && item.file_id) {
        const driveViewUrl = `https://drive.google.com/file/d/${item.file_id}/view`;
        await Linking.openURL(driveViewUrl);
        return;
      }

      const apiBase = await getCurrentBaseUrl();
      const serverRoot = apiBase.replace(/\/api\/v1\/?$/, '');
      const targetUrl = item.download_url?.startsWith('http')
        ? item.download_url
        : `${serverRoot}${item.download_url || `/api/v1/files/${item.id}/download?type=${item.type}`}`;

      await Linking.openURL(targetUrl);
    } catch {
      Alert.alert(
        'Detail Berkas',
        `Nama: ${item.original_name}\nUkuran: ${item.file_size_formatted}\nPenyimpanan: ${
          item.service_type === 'google' ? 'Google Drive' : 'Local Server'
        }`
      );
    }
  };

  const getFileIcon = (name: string): keyof typeof Ionicons.glyphMap => {
    const ext = name.split('.').pop()?.toLowerCase();
    switch (ext) {
      case 'pdf':
        return 'document-text';
      case 'png':
      case 'jpg':
      case 'jpeg':
      case 'webp':
        return 'image';
      case 'mp4':
      case 'webm':
        return 'videocam';
      case 'zip':
      case 'rar':
        return 'archive';
      default:
        return 'document';
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <Header
        title="Dokumen & File"
        subtitle={
          settings.google_drive_enabled
            ? 'Google Drive & Document Hub'
            : 'Document Hub & Attachments'
        }
        rightAction={{
          icon: 'cloud-upload-outline',
          onPress: handlePickAndUpload,
        }}
      />

      {/* Upload Action Banner */}
      <View style={styles.uploadBanner}>
        <View style={styles.uploadInfo}>
          <View style={styles.driveStatusRow}>
            <Ionicons
              name={settings.google_drive_enabled ? 'logo-google' : 'server-outline'}
              size={14}
              color={primaryColor}
              style={{ marginRight: 5 }}
            />
            <Text style={[styles.driveStatusText, { color: primaryColor }]}>
              {settings.google_drive_enabled ? 'Google Drive Sync Aktif' : 'Penyimpanan Server'}
            </Text>
          </View>
          <Text style={styles.uploadTitle}>Unggah Dokumen Baru</Text>
          <Text style={styles.uploadSubtitle}>PDF, Gambar, Video, atau Berkas Project</Text>
        </View>
        <Button
          title={isUploading ? 'Mengunggah...' : 'Pilih File'}
          onPress={handlePickAndUpload}
          isLoading={isUploading}
          size="small"
          icon={<Ionicons name="add" size={18} color="#ffffff" />}
        />
      </View>

      {isLoading ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator size="large" color={primaryColor} />
        </View>
      ) : (
        <FlatList
          data={files}
          keyExtractor={(item) => `${item.type}-${item.id}`}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          ListEmptyComponent={
            <EmptyState
              icon="folder-open-outline"
              title="Belum Ada Dokumen"
              description="Tekan tombol 'Pilih File' di atas untuk mengunggah dokumen baru."
              actionText="Unggah Dokumen"
              onAction={handlePickAndUpload}
            />
          }
          renderItem={({ item }) => (
            <Card style={styles.fileCard} onPress={() => handleOpenFile(item)}>
              <View style={styles.fileRow}>
                {item.is_image && item.preview_url && item.service_type === 'google' ? (
                  <Image
                    source={{ uri: item.preview_url }}
                    style={styles.thumbnailImg}
                    resizeMode="cover"
                  />
                ) : (
                  <View style={[styles.iconCircle, { backgroundColor: '#eff6ff' }]}>
                    <Ionicons name={getFileIcon(item.original_name)} size={24} color={primaryColor} />
                  </View>
                )}

                <View style={styles.fileInfo}>
                  <Text style={styles.fileName} numberOfLines={1}>
                    {item.original_name}
                  </Text>

                  <View style={styles.metaBadgeRow}>
                    <View
                      style={[
                        styles.storageChip,
                        item.service_type === 'google' ? styles.driveChip : styles.localChip,
                      ]}
                    >
                      <Ionicons
                        name={item.service_type === 'google' ? 'logo-google' : 'server-outline'}
                        size={11}
                        color={item.service_type === 'google' ? '#047857' : '#475569'}
                        style={{ marginRight: 4 }}
                      />
                      <Text
                        style={[
                          styles.storageChipText,
                          { color: item.service_type === 'google' ? '#047857' : '#475569' },
                        ]}
                      >
                        {item.service_type === 'google' ? 'Google Drive' : 'Local'}
                      </Text>
                    </View>
                    <Text style={styles.fileMeta}>
                      {item.file_size_formatted} • {formatDate(item.created_at)}
                    </Text>
                  </View>

                  {item.description ? (
                    <Text style={styles.descText} numberOfLines={1}>
                      {item.description}
                    </Text>
                  ) : null}

                  <Text style={styles.uploaderText}>
                    {item.project_title ? `${item.project_title} • ` : ''}Oleh: {item.uploaded_by_name}
                  </Text>
                </View>

                <TouchableOpacity
                  style={styles.downloadBtn}
                  onPress={() => handleOpenFile(item)}
                >
                  <Ionicons
                    name={item.service_type === 'google' ? 'open-outline' : 'download-outline'}
                    size={20}
                    color={primaryColor}
                  />
                </TouchableOpacity>
              </View>
            </Card>
          )}
        />
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  uploadBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    marginHorizontal: 20,
    marginTop: 14,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  uploadInfo: {
    flex: 1,
    marginRight: 10,
  },
  driveStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 3,
  },
  driveStatusText: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  uploadTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
  },
  uploadSubtitle: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  loadingBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContent: {
    padding: 20,
  },
  fileCard: {
    padding: 14,
    marginBottom: 10,
  },
  fileRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#eff6ff',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  thumbnailImg: {
    width: 48,
    height: 48,
    borderRadius: 12,
    marginRight: 12,
    backgroundColor: '#e2e8f0',
  },
  fileInfo: {
    flex: 1,
  },
  fileName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 4,
  },
  metaBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    marginBottom: 2,
  },
  storageChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    marginRight: 8,
  },
  driveChip: {
    backgroundColor: '#ecfdf5',
  },
  localChip: {
    backgroundColor: '#f1f5f9',
  },
  storageChipText: {
    fontSize: 10,
    fontWeight: '700',
  },
  fileMeta: {
    fontSize: 12,
    color: '#64748b',
  },
  descText: {
    fontSize: 12,
    color: '#334155',
    marginTop: 2,
  },
  uploaderText: {
    fontSize: 11,
    color: '#94a3b8',
    marginTop: 2,
  },
  downloadBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#f1f5f9',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
  },
});
