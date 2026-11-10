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
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { Header } from '../../components/Header';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { EmptyState } from '../../components/EmptyState';
import { api } from '../../api/client';
import { DocumentFile } from '../../types/index';
import { formatDate } from '../../utils/formatDate';
import { Ionicons } from '@expo/vector-icons';

export const FilesScreen = () => {
  const [files, setFiles] = useState<DocumentFile[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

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
        formData.append('description', 'Uploaded via PrimeTeam Mobile App');

        await api.uploadFile(formData);
        Alert.alert('Sukses', 'File berhasil diunggah ke repositori.');
        await fetchFiles();
      }
    } catch (err: any) {
      Alert.alert('Gagal Mengunggah', err.message || 'Terjadi kesalahan saat mengunggah file.');
    } finally {
      setIsUploading(false);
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
        return 'image';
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
        subtitle="Document Hub & Attachments"
        rightAction={{
          icon: 'cloud-upload-outline',
          onPress: handlePickAndUpload,
        }}
      />

      {/* Upload Action Banner */}
      <View style={styles.uploadBanner}>
        <View style={styles.uploadInfo}>
          <Text style={styles.uploadTitle}>Unggah Dokumen Baru</Text>
          <Text style={styles.uploadSubtitle}>PDF, Gambar, atau Berkas Project</Text>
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
          <ActivityIndicator size="large" color="#2563eb" />
        </View>
      ) : (
        <FlatList
          data={files}
          keyExtractor={(item) => String(item.id)}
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
            <Card style={styles.fileCard}>
              <View style={styles.fileRow}>
                <View style={styles.iconCircle}>
                  <Ionicons name={getFileIcon(item.original_name)} size={24} color="#2563eb" />
                </View>

                <View style={styles.fileInfo}>
                  <Text style={styles.fileName} numberOfLines={1}>
                    {item.original_name}
                  </Text>
                  <Text style={styles.fileMeta}>
                    {item.file_size_formatted} • {formatDate(item.created_at)}
                  </Text>
                  {item.uploaded_by_name && (
                    <Text style={styles.uploaderText}>Oleh: {item.uploaded_by_name}</Text>
                  )}
                </View>

                <TouchableOpacity
                  style={styles.downloadBtn}
                  onPress={() => Alert.alert('File', `Nama: ${item.original_name}\nUkuran: ${item.file_size_formatted}`)}
                >
                  <Ionicons name="download-outline" size={20} color="#64748b" />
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
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#eff6ff',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  fileInfo: {
    flex: 1,
  },
  fileName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 2,
  },
  fileMeta: {
    fontSize: 12,
    color: '#64748b',
  },
  uploaderText: {
    fontSize: 11,
    color: '#94a3b8',
    marginTop: 2,
  },
  downloadBtn: {
    padding: 8,
  },
});
