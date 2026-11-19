import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  ScrollView,
  Modal,
  TextInput,
  Share,
  Keyboard,
  TouchableWithoutFeedback,
  KeyboardAvoidingView,
  Platform,
  StatusBar as RNStatusBar,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import * as DocumentPicker from 'expo-document-picker';
import * as Haptics from 'expo-haptics';
import { WebView } from 'react-native-webview';
import { Header } from '../../components/Header';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { EmptyState } from '../../components/EmptyState';
import { LiquidLogoLoader, LiquidLoadingOverlay } from '../../components/LoadingScreen';
import { copyTextToClipboard } from '../../components/FilePreviewModal';
import { api, getCurrentBaseUrl } from '../../api/client';
import { usePlatformStore } from '../../store/usePlatformStore';
import {
  DocumentFile,
  FolderItem,
  FileCategory,
  GoogleDocItem,
  GoogleSheetItem,
} from '../../types/index';
import { formatDate } from '../../utils/formatDate';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';

type ActiveHubTab = 'files' | 'gdocs' | 'gsheets';

export const FilesScreen = () => {
  const insets = useSafeAreaInsets();
  const { settings } = usePlatformStore();
  const primaryColor = settings.primary_color || '#00628d';

  const [activeTab, setActiveTab] = useState<ActiveHubTab>('files');

  // File Manager state
  const [folders, setFolders] = useState<FolderItem[]>([]);
  const [files, setFiles] = useState<DocumentFile[]>([]);
  const [categories, setCategories] = useState<FileCategory[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | undefined>(undefined);
  const [folderPath, setFolderPath] = useState<Array<{ id: number; title: string }>>([]);

  // Google Docs & Sheets state
  const [googleDocs, setGoogleDocs] = useState<GoogleDocItem[]>([]);
  const [googleSheets, setGoogleSheets] = useState<GoogleSheetItem[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [downloadingId, setDownloadingId] = useState<number | null>(null);
  const [previewItem, setPreviewItem] = useState<DocumentFile | null>(null);
  const [viewerState, setViewerState] = useState<{
    item: DocumentFile;
    url: string;
    kind: 'image' | 'video' | 'audio' | 'pdf' | 'office' | 'text' | 'google' | 'unsupported';
  } | null>(null);
  const [isOpeningViewer, setIsOpeningViewer] = useState(false);
  const [selectedFolder, setSelectedFolder] = useState<FolderItem | null>(null);
  const [activeDocEditor, setActiveDocEditor] = useState<{
    kind: 'gdoc' | 'gsheet';
    item: GoogleDocItem | GoogleSheetItem;
    mode: 'edit' | 'preview';
  } | null>(null);
  const [selectedGoogleItem, setSelectedGoogleItem] = useState<{
    kind: 'gdoc' | 'gsheet';
    item: GoogleDocItem | GoogleSheetItem;
  } | null>(null);
  const [editingGoogleMeta, setEditingGoogleMeta] = useState<{
    kind: 'gdoc' | 'gsheet';
    id: number;
    title: string;
    description: string;
  } | null>(null);
  const [isSavingMeta, setIsSavingMeta] = useState(false);
  const [serverRootUrl, setServerRootUrl] = useState<string>('https://mobileserver.indodefence.net');

  // Modals for creating Folder / Google Doc / Google Sheet
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createType, setCreateType] = useState<'folder' | 'gdoc' | 'gsheet'>('folder');
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [isCreating, setIsCreating] = useState(false);

  const currentFolderId = folderPath.length > 0 ? folderPath[folderPath.length - 1].id : 0;

  const loadData = useCallback(async () => {
    try {
      const apiBase = await getCurrentBaseUrl();
      setServerRootUrl(apiBase.replace(/\/api\/v\d+\/?$/i, ''));

      if (activeTab === 'files') {
        const [foldersRes, categoriesRes, filesRes]: any = await Promise.all([
          api.getFolders({ parentId: currentFolderId, context: 'file_manager' }),
          api.getFileCategories(),
          api.getFiles({
            folderId: currentFolderId > 0 ? currentFolderId : undefined,
            categoryId: selectedCategoryId,
          }),
        ]);
        if (foldersRes?.data) setFolders(foldersRes.data);
        if (categoriesRes?.data) setCategories(categoriesRes.data);
        if (filesRes?.data) setFiles(filesRes.data);
      } else if (activeTab === 'gdocs') {
        const res: any = await api.getGoogleDocs();
        if (res?.data) setGoogleDocs(res.data);
      } else if (activeTab === 'gsheets') {
        const res: any = await api.getGoogleSheets();
        if (res?.data) setGoogleSheets(res.data);
      }
    } catch {
      // ignore
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  }, [activeTab, currentFolderId, selectedCategoryId]);

  useEffect(() => {
    setIsLoading(true);
    loadData();
  }, [loadData]);

  const onRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  const handleEnterFolder = (folder: FolderItem) => {
    setFolderPath((prev) => [...prev, { id: folder.id, title: folder.title }]);
  };

  const handleBreadcrumbPress = (index: number) => {
    if (index < 0) {
      setFolderPath([]);
    } else {
      setFolderPath((prev) => prev.slice(0, index + 1));
    }
  };

  const handleToggleStarFolder = async (folder: FolderItem) => {
    try {
      await api.toggleStarFolder(folder.id);
      loadData();
    } catch {
      // ignore
    }
  };

  const handleCreateSubmit = async () => {
    if (!newTitle.trim()) {
      Alert.alert('Perhatian', 'Judul wajib diisi.');
      return;
    }
    setIsCreating(true);
    try {
      if (createType === 'folder') {
        await api.createFolder({
          title: newTitle.trim(),
          parentId: currentFolderId,
          parent_id: currentFolderId,
          context: 'file_manager',
        });
        Alert.alert('Sukses', `Folder "${newTitle.trim()}" berhasil dibuat.`);
      } else if (createType === 'gdoc') {
        const res: any = await api.createGoogleDoc({
          title: newTitle.trim(),
          description: newDesc.trim(),
        });
        Alert.alert('Sukses', res?.message || 'Google Docs berhasil dibuat.');
        if (res?.data?.url) {
          Linking.openURL(res.data.url).catch(() => {});
        }
      } else if (createType === 'gsheet') {
        const res: any = await api.createGoogleSheet({
          title: newTitle.trim(),
          description: newDesc.trim(),
        });
        Alert.alert('Sukses', res?.message || 'Google Sheets berhasil dibuat.');
        if (res?.data?.url) {
          Linking.openURL(res.data.url).catch(() => {});
        }
      }
      setNewTitle('');
      setNewDesc('');
      setShowCreateModal(false);
      await loadData();
    } catch (err: any) {
      Alert.alert('Gagal', err.message || 'Gagal membuat item baru.');
    } finally {
      setIsCreating(false);
    }
  };

  const handlePickAndUpload = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        copyToCacheDirectory: true,
        type: '*/*',
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const fileAsset = result.assets[0];
        const maxMb = settings.max_upload_size || 25;
        if (fileAsset.size && fileAsset.size > maxMb * 1024 * 1024) {
          Alert.alert(
            'Ukuran Berkas Terlalu Besar',
            `Ukuran berkas melebihi batas maksimal ${maxMb} MB yang ditetapkan oleh Admin.`
          );
          return;
        }
        setIsUploading(true);

        const formData = new FormData();
        formData.append('description', `Uploaded via ${settings.app_title} Mobile`);
        if (currentFolderId > 0) {
          formData.append('folderId', String(currentFolderId));
        }
        if (selectedCategoryId) {
          formData.append('categoryId', String(selectedCategoryId));
        }
        formData.append('file', {
          uri: fileAsset.uri,
          name: fileAsset.name || `upload-${Date.now()}`,
          type: fileAsset.mimeType || 'application/octet-stream',
        } as any);

        const uploadRes: any = await api.uploadFile(formData);
        const activeUploadPath =
          uploadRes?.data?.upload_doc_path || settings.upload_doc_path || '../paas/files';
        const storageLabel =
          uploadRes?.data?.service_type === 'google'
            ? 'Google Drive'
            : `Server Penyimpanan (${activeUploadPath})`;
        Alert.alert('Sukses', `File berhasil diunggah ke ${storageLabel}.`);
        await loadData();
      }
    } catch (err: any) {
      Alert.alert('Gagal Mengunggah', err.message || 'Terjadi kesalahan saat mengunggah file.');
    } finally {
      setIsUploading(false);
    }
  };

  const getResolvedPreviewUri = (item: DocumentFile | null): string | null => {
    if (!item || !item.preview_url) return null;
    if (item.preview_url.startsWith('http')) return item.preview_url;
    return `${serverRootUrl}${item.preview_url}`;
  };

  const buildDownloadUrl = async (item: DocumentFile): Promise<string> => {
    if (item.service_type === 'google' && item.file_id) {
      return `https://drive.google.com/file/d/${item.file_id}/view`;
    }
    const apiBase = await getCurrentBaseUrl();
    const serverRoot = apiBase.replace(/\/api\/v\d+\/?$/i, '');
    const token = await AsyncStorage.getItem('auth_token');
    const tokenQuery = token ? `&token=${encodeURIComponent(token)}` : '';
    return `${serverRoot}/api/v1/files/${item.id}/download?type=${item.type}${tokenQuery}`;
  };

  const handleOpenFile = (item: DocumentFile) => {
    setPreviewItem(item);
  };

  const getFileViewerKind = (
    item: DocumentFile
  ): 'image' | 'video' | 'audio' | 'pdf' | 'office' | 'text' | 'google' | 'unsupported' => {
    if (item.service_type === 'google' && item.file_id) return 'google';
    const ext = (item.original_name || '').split('.').pop()?.toLowerCase() || '';
    if (item.is_image || ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'svg'].includes(ext)) {
      return 'image';
    }
    if (['mp4', 'mov', 'm4v', 'webm', 'mkv', 'avi'].includes(ext)) return 'video';
    if (['mp3', 'wav', 'm4a', 'ogg', 'aac'].includes(ext)) return 'audio';
    if (ext === 'pdf') return 'pdf';
    if (['doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx'].includes(ext)) return 'office';
    if (['txt', 'csv', 'json', 'log', 'md', 'xml'].includes(ext)) return 'text';
    return 'unsupported';
  };

  const handleOpenDocumentViewer = async (item: DocumentFile) => {
    if (isOpeningViewer) return;
    setIsOpeningViewer(true);
    try {
      const kind = getFileViewerKind(item);
      if (kind === 'google' && item.file_id) {
        setPreviewItem(null);
        setViewerState({
          item,
          url: `https://drive.google.com/file/d/${item.file_id}/preview`,
          kind,
        });
        return;
      }

      await api.checkFileDownload(item.id, item.type);
      const baseDownloadUrl = await buildDownloadUrl(item);
      const inlineUrl = `${baseDownloadUrl}&inline=1`;
      setPreviewItem(null);
      setViewerState({ item, url: inlineUrl, kind });
    } catch (err: any) {
      Alert.alert(
        'Berkas Tidak Tersedia',
        err?.message || 'Berkas fisik tidak ditemukan di penyimpanan server.'
      );
    } finally {
      setIsOpeningViewer(false);
    }
  };

  const handleDownloadFile = async (item: DocumentFile) => {
    if (downloadingId === item.id) return;
    setDownloadingId(item.id);
    try {
      if (item.service_type === 'google' && item.file_id) {
        const driveViewUrl = `https://drive.google.com/file/d/${item.file_id}/view`;
        setPreviewItem(null);
        await Linking.openURL(driveViewUrl);
        return;
      }

      // Pre-check physical file availability inside app so broken files never show raw JSON in browser
      await api.checkFileDownload(item.id, item.type);

      const targetUrl = await buildDownloadUrl(item);
      setPreviewItem(null);
      await Linking.openURL(targetUrl);
    } catch (err: any) {
      Alert.alert(
        'Berkas Tidak Tersedia',
        err?.message || 'Berkas fisik tidak ditemukan di penyimpanan server.'
      );
    } finally {
      setDownloadingId(null);
    }
  };

  const handleShareFile = async (item: DocumentFile) => {
    try {
      const shareUrl = await buildDownloadUrl(item);
      await Share.share({
        title: item.original_name,
        message: `${item.original_name}\n${shareUrl}`,
        url: shareUrl,
      });
    } catch {
      // ignore cancelled share
    }
  };

  const handleDeleteFile = (item: DocumentFile) => {
    Alert.alert(
      'Hapus Berkas',
      `Apakah Anda yakin ingin menghapus "${item.original_name}"?`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: async () => {
            try {
              await api.deleteFile(item.id, item.type);
              loadData();
            } catch (err: any) {
              Alert.alert('Gagal', err.message || 'Tidak dapat menghapus berkas.');
            }
          },
        },
      ]
    );
  };

  const handleSaveGoogleMeta = async () => {
    if (!editingGoogleMeta || !editingGoogleMeta.title.trim()) {
      Alert.alert('Perhatian', 'Judul wajib diisi.');
      return;
    }
    setIsSavingMeta(true);
    try {
      if (editingGoogleMeta.kind === 'gdoc') {
        await api.updateGoogleDoc(editingGoogleMeta.id, {
          title: editingGoogleMeta.title.trim(),
          description: editingGoogleMeta.description.trim(),
        });
      } else {
        await api.updateGoogleSheet(editingGoogleMeta.id, {
          title: editingGoogleMeta.title.trim(),
          description: editingGoogleMeta.description.trim(),
        });
      }
      setEditingGoogleMeta(null);
      Alert.alert('Sukses', 'Informasi dokumen berhasil diperbarui.');
      await loadData();
    } catch (err: any) {
      Alert.alert('Gagal', err.message || 'Gagal memperbarui dokumen.');
    } finally {
      setIsSavingMeta(false);
    }
  };

  const getGoogleEmbedUrl = (
    rawUrl: string | null | undefined,
    mode: 'edit' | 'preview'
  ): string | null => {
    if (!rawUrl) return null;
    if (mode === 'preview') {
      return rawUrl.replace(/\/edit(\?.*)?$/i, '/preview');
    }
    return rawUrl.includes('/preview')
      ? rawUrl.replace(/\/preview(\?.*)?$/i, '/edit')
      : rawUrl;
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

  const openModal = (type: 'folder' | 'gdoc' | 'gsheet') => {
    setCreateType(type);
    setNewTitle('');
    setNewDesc('');
    setShowCreateModal(true);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <Header
        title="File Manager & Google Hub"
        subtitle={
          settings.google_drive_enabled
            ? 'Google Drive, Docs, Sheets & Folder Terintegrasi'
            : 'Document Hub & Folder Manager'
        }
        rightAction={{
          icon: activeTab === 'files' ? 'cloud-upload-outline' : 'add-circle-outline',
          onPress: () => {
            if (activeTab === 'files') handlePickAndUpload();
            else if (activeTab === 'gdocs') openModal('gdoc');
            else openModal('gsheet');
          },
        }}
      />

      {/* Top Hub Switcher: File Manager | Google Docs | Google Sheets */}
      <View style={styles.hubTabs}>
        <TouchableOpacity
          style={[
            styles.hubTabBtn,
            activeTab === 'files' && { backgroundColor: primaryColor, borderColor: primaryColor },
          ]}
          onPress={() => setActiveTab('files')}
        >
          <Ionicons
            name="folder-open-outline"
            size={15}
            color={activeTab === 'files' ? '#ffffff' : '#475569'}
          />
          <Text style={[styles.hubTabText, activeTab === 'files' && styles.hubTabTextActive]}>
            File & Folder
          </Text>
        </TouchableOpacity>

        {settings.google_docs_enabled && (
          <TouchableOpacity
            style={[
              styles.hubTabBtn,
              activeTab === 'gdocs' && { backgroundColor: '#2563eb', borderColor: '#2563eb' },
            ]}
            onPress={() => setActiveTab('gdocs')}
          >
            <Ionicons
              name="document-text-outline"
              size={15}
              color={activeTab === 'gdocs' ? '#ffffff' : '#2563eb'}
            />
            <Text style={[styles.hubTabText, activeTab === 'gdocs' && styles.hubTabTextActive]}>
              Google Docs
            </Text>
          </TouchableOpacity>
        )}

        {settings.google_sheets_enabled && (
          <TouchableOpacity
            style={[
              styles.hubTabBtn,
              activeTab === 'gsheets' && { backgroundColor: '#059669', borderColor: '#059669' },
            ]}
            onPress={() => setActiveTab('gsheets')}
          >
            <Ionicons
              name="grid-outline"
              size={15}
              color={activeTab === 'gsheets' ? '#ffffff' : '#059669'}
            />
            <Text style={[styles.hubTabText, activeTab === 'gsheets' && styles.hubTabTextActive]}>
              Google Sheets
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {activeTab === 'files' ? (
        <>
          {/* Breadcrumb & Folder Action Bar */}
          <View style={styles.breadcrumbBar}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1 }}>
              <TouchableOpacity
                style={styles.breadcrumbItem}
                onPress={() => handleBreadcrumbPress(-1)}
              >
                <Ionicons name="home-outline" size={14} color={primaryColor} />
                <Text style={[styles.breadcrumbText, { color: primaryColor }]}>Root</Text>
              </TouchableOpacity>
              {folderPath.map((fp, idx) => (
                <View key={fp.id} style={styles.breadcrumbRow}>
                  <Ionicons name="chevron-forward" size={13} color="#94a3b8" />
                  <TouchableOpacity
                    style={styles.breadcrumbItem}
                    onPress={() => handleBreadcrumbPress(idx)}
                  >
                    <Text
                      style={[
                        styles.breadcrumbText,
                        idx === folderPath.length - 1 && { fontWeight: '800', color: '#0f172a' },
                      ]}
                    >
                      {fp.title}
                    </Text>
                  </TouchableOpacity>
                </View>
              ))}
            </ScrollView>

            <View style={styles.actionBtnsRight}>
              <TouchableOpacity
                style={[styles.newFolderBtn, { borderColor: primaryColor }]}
                onPress={() => openModal('folder')}
              >
                <Ionicons name="folder-open-outline" size={14} color={primaryColor} />
                <Text style={[styles.newFolderText, { color: primaryColor }]}>+ Folder</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.uploadSmallBtn, { backgroundColor: primaryColor }]}
                onPress={handlePickAndUpload}
                disabled={isUploading}
              >
                <Ionicons name="cloud-upload-outline" size={14} color="#ffffff" />
                <Text style={styles.uploadSmallText}>
                  {isUploading ? 'Upload...' : 'Upload'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* File Categories Filter Chips (`permana_file_category`) */}
          {categories.length > 0 && (
            <View style={styles.categoryScrollWrap}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.categoryScroll}
              >
                <TouchableOpacity
                  style={[
                    styles.catChip,
                    selectedCategoryId === undefined && {
                      backgroundColor: primaryColor,
                      borderColor: primaryColor,
                    },
                  ]}
                  onPress={() => setSelectedCategoryId(undefined)}
                >
                  <Text
                    style={[
                      styles.catChipText,
                      selectedCategoryId === undefined && { color: '#ffffff' },
                    ]}
                  >
                    Semua Kategori
                  </Text>
                </TouchableOpacity>

                {categories.map((cat) => {
                  const active = selectedCategoryId === cat.id;
                  return (
                    <TouchableOpacity
                      key={cat.id}
                      style={[
                        styles.catChip,
                        active && { backgroundColor: primaryColor, borderColor: primaryColor },
                      ]}
                      onPress={() => setSelectedCategoryId(active ? undefined : cat.id)}
                    >
                      <Text style={[styles.catChipText, active && { color: '#ffffff' }]}>
                        {cat.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          )}

          {isLoading ? (
            <View style={styles.loadingBox}>
              <LiquidLogoLoader message="Memuat berkas & folder..." />
            </View>
          ) : (
            <FlatList
              data={files}
              keyExtractor={(item) => `${item.type}-${item.id}`}
              contentContainerStyle={styles.listContent}
              initialNumToRender={10}
              maxToRenderPerBatch={10}
              windowSize={7}
              removeClippedSubviews={true}
              refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
              ListHeaderComponent={
                folders.length > 0 ? (
                  <View style={styles.foldersSection}>
                    <Text style={styles.sectionSmallTitle}>
                      FOLDER ({folders.length})
                    </Text>
                    <View style={styles.folderGrid}>
                      {folders.map((folder) => (
                        <TouchableOpacity
                          key={folder.id}
                          style={styles.folderCard}
                          onPress={() => handleEnterFolder(folder)}
                          onLongPress={() => {
                            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
                            setSelectedFolder(folder);
                          }}
                          delayLongPress={320}
                        >
                          <View style={styles.folderCardTop}>
                            <View style={[styles.folderIconBox, { backgroundColor: '#fef3c7' }]}>
                              <Ionicons name="folder" size={22} color="#d97706" />
                            </View>
                            <TouchableOpacity onPress={() => handleToggleStarFolder(folder)}>
                              <Ionicons
                                name={folder.is_starred ? 'star' : 'star-outline'}
                                size={18}
                                color={folder.is_starred ? '#f59e0b' : '#94a3b8'}
                              />
                            </TouchableOpacity>
                          </View>
                          <Text style={styles.folderTitle} numberOfLines={1}>
                            {folder.title}
                          </Text>
                          <Text style={styles.folderMeta}>
                            {folder.subfolder_count} folder • {folder.file_count} berkas
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                    <Text style={[styles.sectionSmallTitle, { marginTop: 14 }]}>
                      BERKAS & DOKUMEN ({files.length})
                    </Text>
                  </View>
                ) : undefined
              }
              ListEmptyComponent={
                <EmptyState
                  icon="folder-open-outline"
                  title="Belum Ada Berkas di Sini"
                  description="Unggah berkas baru ke Google Drive atau buat folder untuk mengelompokkan dokumen."
                  actionText="Unggah Dokumen"
                  onAction={handlePickAndUpload}
                />
              }
              renderItem={({ item }) => {
                const thumbUri = item.is_image ? getResolvedPreviewUri(item) : null;
                return (
                <Card
                  style={styles.fileCard}
                  onPress={() => handleOpenFile(item)}
                  onLongPress={() => handleOpenDocumentViewer(item)}
                >
                  <View style={styles.fileRow}>
                    {thumbUri ? (
                      <Image
                        source={{ uri: thumbUri }}
                        style={styles.thumbnailImg}
                        resizeMode="cover"
                      />
                    ) : (
                      <View style={[styles.iconCircle, { backgroundColor: `${primaryColor}14` }]}>
                        <Ionicons
                          name={getFileIcon(item.original_name)}
                          size={24}
                          color={primaryColor}
                        />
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
                            name={
                              item.service_type === 'google' ? 'logo-google' : 'server-outline'
                            }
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

                        {item.category_name ? (
                          <View style={[styles.catBadge, { backgroundColor: `${primaryColor}15` }]}>
                            <Text style={[styles.catBadgeText, { color: primaryColor }]}>
                              {item.category_name}
                            </Text>
                          </View>
                        ) : null}

                        <Text style={styles.fileMeta}>
                          {item.file_size_formatted} • {formatDate(item.created_at)}
                        </Text>
                      </View>

                      {item.folder_title ? (
                        <Text style={styles.folderTagText}>
                          📁 Folder: {item.folder_title}
                        </Text>
                      ) : null}

                      <Text style={styles.uploaderText}>
                        {item.project_title ? `${item.project_title} • ` : ''}Oleh:{' '}
                        {item.uploaded_by_name}
                      </Text>
                    </View>

                    <View style={styles.fileActionsCol}>
                      <TouchableOpacity
                        style={styles.downloadBtn}
                        onPress={() => handleDownloadFile(item)}
                        disabled={downloadingId === item.id}
                      >
                        {downloadingId === item.id ? (
                          <ActivityIndicator size="small" color={primaryColor} />
                        ) : (
                          <Ionicons
                            name={
                              item.service_type === 'google' ? 'open-outline' : 'download-outline'
                            }
                            size={18}
                            color={primaryColor}
                          />
                        )}
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.downloadBtn, { marginTop: 6, backgroundColor: '#fef2f2' }]}
                        onPress={() => handleDeleteFile(item)}
                      >
                        <Ionicons name="trash-outline" size={16} color="#ef4444" />
                      </TouchableOpacity>
                    </View>
                  </View>
                </Card>
                );
              }}
            />
          )}
        </>
      ) : activeTab === 'gdocs' ? (
        /* GOOGLE DOCS TAB */
        isLoading ? (
          <View style={styles.loadingBox}>
            <LiquidLogoLoader message="Memuat Google Docs..." />
          </View>
        ) : (
          <FlatList
            data={googleDocs}
            keyExtractor={(item) => String(item.id)}
            contentContainerStyle={styles.listContent}
            initialNumToRender={10}
            maxToRenderPerBatch={10}
            windowSize={7}
            removeClippedSubviews={true}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
            ListHeaderComponent={
              <View style={styles.googleBanner}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.googleBannerTitle}>Google Docs Terintegrasi</Text>
                  <Text style={styles.googleBannerSub}>
                    Ketuk untuk membuka editor langsung • Tahan untuk detail
                  </Text>
                </View>
                <Button
                  title="+ Buat Doc"
                  size="small"
                  onPress={() => openModal('gdoc')}
                />
              </View>
            }
            renderItem={({ item }) => (
              <Card
                style={styles.fileCard}
                onPress={() => {
                  const targetUrl = item.url || item.open_url;
                  if (targetUrl) {
                    setActiveDocEditor({
                      kind: 'gdoc',
                      item: { ...item, url: targetUrl },
                      mode: 'edit',
                    });
                  } else {
                    setSelectedGoogleItem({ kind: 'gdoc', item });
                  }
                }}
                onLongPress={() => setSelectedGoogleItem({ kind: 'gdoc', item })}
              >
                <View style={styles.fileRow}>
                  <View style={[styles.iconCircle, { backgroundColor: '#dbeafe' }]}>
                    <Ionicons name="document-text" size={24} color="#2563eb" />
                  </View>
                  <View style={styles.fileInfo}>
                    <Text style={styles.fileName}>{item.title}</Text>
                    {item.description ? (
                      <Text style={styles.descText} numberOfLines={2}>
                        {item.description}
                      </Text>
                    ) : null}
                    <Text style={styles.uploaderText}>Dibuat oleh: {item.creator_name}</Text>
                  </View>
                  <TouchableOpacity
                    style={[styles.downloadBtn, { backgroundColor: '#eff6ff' }]}
                    onPress={() => setSelectedGoogleItem({ kind: 'gdoc', item })}
                  >
                    <Ionicons name="create-outline" size={18} color="#2563eb" />
                  </TouchableOpacity>
                </View>
              </Card>
            )}
          />
        )
      ) : (
        /* GOOGLE SHEETS TAB */
        isLoading ? (
          <View style={styles.loadingBox}>
            <LiquidLogoLoader message="Memuat Google Sheets..." />
          </View>
        ) : (
          <FlatList
            data={googleSheets}
            keyExtractor={(item) => String(item.id)}
            contentContainerStyle={styles.listContent}
            initialNumToRender={10}
            maxToRenderPerBatch={10}
            windowSize={7}
            removeClippedSubviews={true}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
            ListHeaderComponent={
              <View style={[styles.googleBanner, { borderColor: '#a7f3d0', backgroundColor: '#ecfdf5' }]}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.googleBannerTitle, { color: '#065f46' }]}>
                    Google Sheets Terintegrasi
                  </Text>
                  <Text style={[styles.googleBannerSub, { color: '#047857' }]}>
                    Ketuk untuk membuka editor langsung • Tahan untuk detail
                  </Text>
                </View>
                <Button
                  title="+ Buat Sheet"
                  size="small"
                  onPress={() => openModal('gsheet')}
                />
              </View>
            }
            renderItem={({ item }) => (
              <Card
                style={styles.fileCard}
                onPress={() => {
                  const targetUrl = item.url || item.open_url;
                  if (targetUrl) {
                    setActiveDocEditor({
                      kind: 'gsheet',
                      item: { ...item, url: targetUrl },
                      mode: 'edit',
                    });
                  } else {
                    setSelectedGoogleItem({ kind: 'gsheet', item });
                  }
                }}
                onLongPress={() => setSelectedGoogleItem({ kind: 'gsheet', item })}
              >
                <View style={styles.fileRow}>
                  <View style={[styles.iconCircle, { backgroundColor: '#d1fae5' }]}>
                    <Ionicons name="grid" size={24} color="#059669" />
                  </View>
                  <View style={styles.fileInfo}>
                    <Text style={styles.fileName}>{item.title}</Text>
                    {item.description ? (
                      <Text style={styles.descText} numberOfLines={2}>
                        {item.description}
                      </Text>
                    ) : null}
                    <Text style={styles.uploaderText}>Dibuat oleh: {item.creator_name}</Text>
                  </View>
                  <TouchableOpacity
                    style={[styles.downloadBtn, { backgroundColor: '#ecfdf5' }]}
                    onPress={() => setSelectedGoogleItem({ kind: 'gsheet', item })}
                  >
                    <Ionicons name="create-outline" size={18} color="#059669" />
                  </TouchableOpacity>
                </View>
              </Card>
            )}
          />
        )
      )}

      {/* Modal Create Folder / Google Doc / Google Sheet */}
      <Modal visible={showCreateModal} transparent animationType="slide">
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior="padding"
        >
        <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
          <View
            style={[
              styles.modalOverlay,
              { paddingTop: Math.max(insets.top, 20), paddingBottom: Math.max(insets.bottom, 20) },
            ]}
          >
            <TouchableWithoutFeedback onPress={() => {}}>
              <View style={styles.modalBox}>
                <Text style={styles.modalTitle}>
                  {createType === 'folder'
                    ? 'Buat Folder Baru'
                    : createType === 'gdoc'
                    ? 'Buat Google Docs Baru'
                    : 'Buat Google Sheets Baru'}
                </Text>

                {createType === 'folder' && (
                  <Text style={styles.folderLocationHint}>
                    Lokasi: Root{folderPath.length > 0 ? ` / ${folderPath.map((f) => f.title).join(' / ')}` : ''}
                  </Text>
                )}

            <Text style={styles.inputLabel}>Judul / Nama</Text>
            <TextInput
              style={styles.textInput}
              placeholder={
                createType === 'folder'
                  ? 'Contoh: Dokumen Kontrak 2026'
                  : 'Masukkan judul dokumen...'
              }
              value={newTitle}
              onChangeText={setNewTitle}
            />

            {createType !== 'folder' && (
              <>
                <Text style={styles.inputLabel}>Deskripsi (Opsional)</Text>
                <TextInput
                  style={[styles.textInput, { height: 70, textAlignVertical: 'top' }]}
                  placeholder="Deskripsi singkat..."
                  multiline
                  value={newDesc}
                  onChangeText={setNewDesc}
                />
              </>
            )}

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setShowCreateModal(false)}
              >
                <Text style={styles.cancelBtnText}>Batal</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.saveBtn, { backgroundColor: primaryColor }]}
                onPress={handleCreateSubmit}
                disabled={isCreating}
              >
                <Text style={styles.saveBtnText}>
                  {isCreating ? 'Menyimpan...' : 'Simpan'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
        </KeyboardAvoidingView>
      </Modal>

      <LiquidLoadingOverlay visible={isUploading} message="Mengunggah berkas..." />

      {/* Long-Press Folder Detail Modal */}
      <Modal
        visible={Boolean(selectedFolder)}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedFolder(null)}
      >
        <TouchableOpacity
          style={[
            styles.modalOverlay,
            { paddingTop: Math.max(insets.top, 20), paddingBottom: Math.max(insets.bottom, 20) },
          ]}
          activeOpacity={1}
          onPress={() => setSelectedFolder(null)}
        >
          <TouchableOpacity activeOpacity={1} style={styles.previewModalBox} onPress={() => {}}>
            {selectedFolder ? (
              <>
                <View style={styles.previewHeader}>
                  <Text style={styles.previewTitle}>{selectedFolder.title}</Text>
                  <TouchableOpacity
                    style={styles.previewCloseIconBtn}
                    onPress={() => setSelectedFolder(null)}
                  >
                    <Ionicons name="close" size={20} color="#64748b" />
                  </TouchableOpacity>
                </View>
                <View style={styles.previewMetaCard}>
                  <View style={styles.previewMetaRow}>
                    <Text style={styles.previewMetaLabel}>Subfolder</Text>
                    <Text style={styles.previewMetaValue}>{selectedFolder.subfolder_count}</Text>
                  </View>
                  <View style={styles.previewMetaRow}>
                    <Text style={styles.previewMetaLabel}>Jumlah Berkas</Text>
                    <Text style={styles.previewMetaValue}>{selectedFolder.file_count}</Text>
                  </View>
                  <View style={styles.previewMetaRow}>
                    <Text style={styles.previewMetaLabel}>Dibuat oleh</Text>
                    <Text style={styles.previewMetaValue}>{selectedFolder.creator_name}</Text>
                  </View>
                </View>
                <View style={styles.previewActionsCol}>
                  <TouchableOpacity
                    style={[styles.previewPrimaryBtn, { backgroundColor: primaryColor }]}
                    onPress={() => {
                      const f = selectedFolder;
                      setSelectedFolder(null);
                      handleEnterFolder(f);
                    }}
                  >
                    <Ionicons name="folder-open-outline" size={18} color="#ffffff" />
                    <Text style={styles.previewPrimaryBtnText}>Buka Folder</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.previewSecondaryBtn}
                    onPress={() => {
                      const f = selectedFolder;
                      setSelectedFolder(null);
                      handleToggleStarFolder(f);
                    }}
                  >
                    <Ionicons
                      name={selectedFolder.is_starred ? 'star' : 'star-outline'}
                      size={16}
                      color="#f59e0b"
                    />
                    <Text style={styles.previewSecondaryBtnText}>
                      {selectedFolder.is_starred ? 'Hapus dari Favorit' : 'Tandai Favorit'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </>
            ) : null}
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* Google Docs / Sheets Long-Press Detail & Edit Popup */}
      <Modal
        visible={Boolean(selectedGoogleItem)}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedGoogleItem(null)}
      >
        <TouchableOpacity
          style={[
            styles.modalOverlay,
            { paddingTop: Math.max(insets.top, 20), paddingBottom: Math.max(insets.bottom, 20) },
          ]}
          activeOpacity={1}
          onPress={() => setSelectedGoogleItem(null)}
        >
          <TouchableOpacity activeOpacity={1} style={styles.previewModalBox} onPress={() => {}}>
            {selectedGoogleItem ? (
              <>
                <View style={styles.previewHeader}>
                  <Text style={styles.previewTitle}>{selectedGoogleItem.item.title}</Text>
                  <TouchableOpacity
                    style={styles.previewCloseIconBtn}
                    onPress={() => setSelectedGoogleItem(null)}
                  >
                    <Ionicons name="close" size={20} color="#64748b" />
                  </TouchableOpacity>
                </View>
                <View style={styles.previewMetaCard}>
                  <View style={styles.previewMetaRow}>
                    <Text style={styles.previewMetaLabel}>Jenis</Text>
                    <Text style={styles.previewMetaValue}>
                      {selectedGoogleItem.kind === 'gdoc' ? 'Google Docs' : 'Google Sheets'}
                    </Text>
                  </View>
                  <View style={styles.previewMetaRow}>
                    <Text style={styles.previewMetaLabel}>Pembuat</Text>
                    <Text style={styles.previewMetaValue}>
                      {selectedGoogleItem.item.creator_name}
                    </Text>
                  </View>
                  {selectedGoogleItem.item.description ? (
                    <Text style={[styles.descText, { marginTop: 4 }]}>
                      {selectedGoogleItem.item.description}
                    </Text>
                  ) : null}
                </View>
                <View style={styles.previewActionsCol}>
                  {(selectedGoogleItem.item.url || selectedGoogleItem.item.open_url) && (
                    <TouchableOpacity
                      style={[
                        styles.previewPrimaryBtn,
                        {
                          backgroundColor:
                            selectedGoogleItem.kind === 'gdoc' ? '#2563eb' : '#059669',
                        },
                      ]}
                      onPress={() => {
                        const target = selectedGoogleItem;
                        const targetUrl = target.item.url || target.item.open_url;
                        setSelectedGoogleItem(null);
                        setActiveDocEditor({
                          kind: target.kind,
                          item: { ...target.item, url: targetUrl },
                          mode: 'edit',
                        });
                      }}
                    >
                      <Ionicons name="create-outline" size={18} color="#ffffff" />
                      <Text style={styles.previewPrimaryBtnText}>Buka Editor In-App</Text>
                    </TouchableOpacity>
                  )}
                  <View style={styles.previewSecondaryRow}>
                    <TouchableOpacity
                      style={styles.previewSecondaryBtn}
                      onPress={() => {
                        const target = selectedGoogleItem;
                        setSelectedGoogleItem(null);
                        setEditingGoogleMeta({
                          kind: target.kind,
                          id: target.item.id,
                          title: target.item.title,
                          description: target.item.description || '',
                        });
                      }}
                    >
                      <Ionicons name="pencil-outline" size={16} color="#334155" />
                      <Text style={styles.previewSecondaryBtnText}>Edit Info</Text>
                    </TouchableOpacity>
                    {(selectedGoogleItem.item.url || selectedGoogleItem.item.open_url) && (
                      <TouchableOpacity
                        style={styles.previewSecondaryBtn}
                        onPress={() => {
                          const targetUrl =
                            selectedGoogleItem.item.url || selectedGoogleItem.item.open_url;
                          setSelectedGoogleItem(null);
                          if (targetUrl) Linking.openURL(targetUrl).catch(() => {});
                        }}
                      >
                        <Ionicons name="open-outline" size={16} color="#334155" />
                        <Text style={styles.previewSecondaryBtnText}>Browser</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              </>
            ) : null}
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* Edit Google Doc / Sheet Metadata Modal */}
      <Modal
        visible={Boolean(editingGoogleMeta)}
        transparent
        animationType="slide"
        onRequestClose={() => setEditingGoogleMeta(null)}
      >
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior="padding"
        >
        <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
          <View
            style={[
              styles.modalOverlay,
              { paddingTop: Math.max(insets.top, 20), paddingBottom: Math.max(insets.bottom, 20) },
            ]}
          >
            <TouchableWithoutFeedback onPress={() => {}}>
              <View style={styles.modalBox}>
                <Text style={styles.modalTitle}>
                  Edit {editingGoogleMeta?.kind === 'gdoc' ? 'Google Docs' : 'Google Sheets'}
                </Text>
                <Text style={styles.inputLabel}>Judul</Text>
                <TextInput
                  style={styles.textInput}
                  value={editingGoogleMeta?.title || ''}
                  onChangeText={(t) =>
                    setEditingGoogleMeta((prev) => (prev ? { ...prev, title: t } : prev))
                  }
                />
                <Text style={styles.inputLabel}>Deskripsi</Text>
                <TextInput
                  style={[styles.textInput, { height: 80, textAlignVertical: 'top' }]}
                  multiline
                  value={editingGoogleMeta?.description || ''}
                  onChangeText={(d) =>
                    setEditingGoogleMeta((prev) => (prev ? { ...prev, description: d } : prev))
                  }
                />
                <View style={styles.modalActions}>
                  <TouchableOpacity
                    style={styles.cancelBtn}
                    onPress={() => setEditingGoogleMeta(null)}
                  >
                    <Text style={styles.cancelBtnText}>Batal</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.saveBtn, { backgroundColor: primaryColor }]}
                    onPress={handleSaveGoogleMeta}
                    disabled={isSavingMeta}
                  >
                    <Text style={styles.saveBtnText}>
                      {isSavingMeta ? 'Menyimpan...' : 'Simpan'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
        </KeyboardAvoidingView>
      </Modal>

      {/* Full-Screen In-App Google Docs & Sheets Editor / Preview WebView Modal */}
      <Modal
        visible={Boolean(activeDocEditor)}
        animationType="slide"
        statusBarTranslucent={false}
        onRequestClose={() => setActiveDocEditor(null)}
      >
        <View
          style={[
            styles.safeArea,
            {
              paddingTop: Math.max(
                insets.top,
                Platform.OS === 'android' ? RNStatusBar.currentHeight || 24 : 0
              ),
              paddingBottom: Math.max(insets.bottom, 8),
            },
          ]}
        >
          {activeDocEditor ? (
            <>
              <View style={styles.editorHeader}>
                <TouchableOpacity
                  style={styles.editorBackBtn}
                  onPress={() => setActiveDocEditor(null)}
                >
                  <Ionicons name="close" size={22} color="#0f172a" />
                </TouchableOpacity>
                <View style={{ flex: 1 }}>
                  <Text style={styles.editorTitle} numberOfLines={1}>
                    {activeDocEditor.item.title}
                  </Text>
                  <Text style={styles.editorSubtitle}>
                    {activeDocEditor.kind === 'gdoc' ? 'Google Docs Editor' : 'Google Sheets Editor'}
                  </Text>
                </View>
                <View style={styles.editorModeGroup}>
                  <TouchableOpacity
                    style={[
                      styles.editorModeBtn,
                      activeDocEditor.mode === 'edit' && { backgroundColor: primaryColor },
                    ]}
                    onPress={() =>
                      setActiveDocEditor((prev) => (prev ? { ...prev, mode: 'edit' } : prev))
                    }
                  >
                    <Text
                      style={[
                        styles.editorModeText,
                        activeDocEditor.mode === 'edit' && { color: '#ffffff' },
                      ]}
                    >
                      Editor
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.editorModeBtn,
                      activeDocEditor.mode === 'preview' && { backgroundColor: primaryColor },
                    ]}
                    onPress={() =>
                      setActiveDocEditor((prev) => (prev ? { ...prev, mode: 'preview' } : prev))
                    }
                  >
                    <Text
                      style={[
                        styles.editorModeText,
                        activeDocEditor.mode === 'preview' && { color: '#ffffff' },
                      ]}
                    >
                      Preview
                    </Text>
                  </TouchableOpacity>
                </View>
                <TouchableOpacity
                  style={styles.editorExtBtn}
                  onPress={() => {
                    const url = activeDocEditor.item.url || activeDocEditor.item.open_url;
                    if (url) Linking.openURL(url).catch(() => {});
                  }}
                >
                  <Ionicons name="open-outline" size={20} color={primaryColor} />
                </TouchableOpacity>
              </View>

              {settings.prevent_screenshot ? (
                <View style={[styles.antiScreenshotBanner, { marginHorizontal: 14, marginTop: 8, marginBottom: 4 }]}>
                  <Ionicons name="shield-checkmark" size={15} color="#b45309" />
                  <Text style={styles.antiScreenshotBannerText}>
                    Screenshot & rekam layar tidak diizinkan oleh admin
                  </Text>
                </View>
              ) : null}

              <WebView
                source={{
                  uri:
                    getGoogleEmbedUrl(
                      activeDocEditor.item.url || activeDocEditor.item.open_url,
                      activeDocEditor.mode
                    ) || 'https://docs.google.com',
                }}
                startInLoadingState
                javaScriptEnabled
                domStorageEnabled
                thirdPartyCookiesEnabled
                sharedCookiesEnabled
                renderLoading={() => (
                  <View style={styles.webViewLoading}>
                    <LiquidLogoLoader message="Membuka editor Google..." />
                  </View>
                )}
              />
            </>
          ) : null}
        </View>
      </Modal>

      {/* In-App File Preview & Action Modal */}
      <Modal
        visible={Boolean(previewItem)}
        transparent
        animationType="fade"
        onRequestClose={() => setPreviewItem(null)}
      >
        <View
          style={[
            styles.modalOverlay,
            { paddingTop: Math.max(insets.top, 20), paddingBottom: Math.max(insets.bottom, 20) },
          ]}
        >
          <View style={styles.previewModalBox}>
            {previewItem ? (
              <>
                <View style={styles.previewHeader}>
                  <Text style={styles.previewTitle} numberOfLines={2}>
                    {previewItem.original_name}
                  </Text>
                  <TouchableOpacity
                    style={styles.previewCloseIconBtn}
                    onPress={() => setPreviewItem(null)}
                  >
                    <Ionicons name="close" size={20} color="#64748b" />
                  </TouchableOpacity>
                </View>

                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => handleOpenDocumentViewer(previewItem)}
                  disabled={isOpeningViewer}
                >
                  {previewItem.is_image && getResolvedPreviewUri(previewItem) ? (
                    <View style={styles.previewImageContainer}>
                      <Image
                        source={{ uri: getResolvedPreviewUri(previewItem)! }}
                        style={styles.previewFullImage}
                        resizeMode="contain"
                      />
                    </View>
                  ) : (
                    <View style={[styles.previewIconHero, { backgroundColor: `${primaryColor}14` }]}>
                      <Ionicons
                        name={getFileIcon(previewItem.original_name)}
                        size={48}
                        color={primaryColor}
                      />
                    </View>
                  )}
                  <View style={styles.tapToPreviewPill}>
                    <Ionicons name="eye-outline" size={14} color={primaryColor} />
                    <Text style={[styles.tapToPreviewText, { color: primaryColor }]}>
                      {isOpeningViewer ? 'Membuka dokumen...' : 'Ketuk lagi untuk membuka dokumen'}
                    </Text>
                  </View>
                </TouchableOpacity>

                <View style={styles.previewMetaCard}>
                  <View style={styles.previewMetaRow}>
                    <Text style={styles.previewMetaLabel}>Ukuran</Text>
                    <Text style={styles.previewMetaValue}>{previewItem.file_size_formatted}</Text>
                  </View>
                  <View style={styles.previewMetaRow}>
                    <Text style={styles.previewMetaLabel}>Penyimpanan</Text>
                    <Text style={styles.previewMetaValue}>
                      {previewItem.service_type === 'google' ? 'Google Drive' : 'Local Server'}
                    </Text>
                  </View>
                  {previewItem.category_name ? (
                    <View style={styles.previewMetaRow}>
                      <Text style={styles.previewMetaLabel}>Kategori</Text>
                      <Text style={styles.previewMetaValue}>{previewItem.category_name}</Text>
                    </View>
                  ) : null}
                  {previewItem.folder_title ? (
                    <View style={styles.previewMetaRow}>
                      <Text style={styles.previewMetaLabel}>Folder</Text>
                      <Text style={styles.previewMetaValue}>{previewItem.folder_title}</Text>
                    </View>
                  ) : null}
                  <View style={styles.previewMetaRow}>
                    <Text style={styles.previewMetaLabel}>Diunggah oleh</Text>
                    <Text style={styles.previewMetaValue}>{previewItem.uploaded_by_name}</Text>
                  </View>
                  <View style={styles.previewMetaRow}>
                    <Text style={styles.previewMetaLabel}>Tanggal</Text>
                    <Text style={styles.previewMetaValue}>
                      {formatDate(previewItem.created_at)}
                    </Text>
                  </View>
                </View>

                {settings.prevent_screenshot ? (
                  <View style={styles.antiScreenshotBanner}>
                    <Ionicons name="shield-checkmark" size={16} color="#b45309" />
                    <Text style={styles.antiScreenshotBannerText}>
                      Screenshot tidak diizinkan oleh admin — Berbagi eksternal dinonaktifkan
                    </Text>
                  </View>
                ) : null}

                <View style={styles.previewActionsCol}>
                  <TouchableOpacity
                    style={[styles.previewPrimaryBtn, { backgroundColor: primaryColor }]}
                    onPress={() => handleOpenDocumentViewer(previewItem)}
                    disabled={isOpeningViewer}
                  >
                    {isOpeningViewer ? (
                      <ActivityIndicator size="small" color="#ffffff" />
                    ) : (
                      <Ionicons name="eye-outline" size={18} color="#ffffff" />
                    )}
                    <Text style={styles.previewPrimaryBtnText}>
                      {isOpeningViewer ? 'Memuat Dokumen...' : 'Buka / Preview Dokumen'}
                    </Text>
                  </TouchableOpacity>

                  <View style={styles.previewSecondaryRow}>
                    <TouchableOpacity
                      style={styles.previewSecondaryBtn}
                      onPress={async () => {
                        const url = await buildDownloadUrl(previewItem);
                        const ok = await copyTextToClipboard(url);
                        if (ok) {
                          Alert.alert('URL Disalin', 'Tautan berkas berhasil disalin ke clipboard.');
                        } else {
                          Alert.alert('Tautan Berkas', url);
                        }
                      }}
                    >
                      <Ionicons name="copy-outline" size={16} color="#334155" />
                      <Text style={styles.previewSecondaryBtnText}>Salin URL</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.previewSecondaryBtn}
                      onPress={() => handleDownloadFile(previewItem)}
                      disabled={downloadingId === previewItem.id}
                    >
                      {downloadingId === previewItem.id ? (
                        <ActivityIndicator size="small" color="#334155" />
                      ) : (
                        <Ionicons name="globe-outline" size={16} color="#334155" />
                      )}
                      <Text style={styles.previewSecondaryBtnText}>Buka di Web</Text>
                    </TouchableOpacity>
                    {!settings.prevent_screenshot ? (
                      <TouchableOpacity
                        style={styles.previewSecondaryBtn}
                        onPress={() => handleShareFile(previewItem)}
                      >
                        <Ionicons name="share-social-outline" size={16} color="#334155" />
                        <Text style={styles.previewSecondaryBtnText}>Bagikan</Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                </View>
              </>
            ) : null}
          </View>
        </View>
      </Modal>

      {/* Full-Screen Adaptive Document Viewer Modal (Image, Video, Audio, PDF, Office, Text, Google Drive) */}
      <Modal
        visible={Boolean(viewerState)}
        animationType="slide"
        onRequestClose={() => setViewerState(null)}
      >
        <View
          style={[
            styles.safeArea,
            {
              backgroundColor: viewerState?.kind === 'video' ? '#000000' : '#f8fafc',
              paddingTop: Math.max(
                insets.top,
                Platform.OS === 'android' ? RNStatusBar.currentHeight || 24 : 0
              ),
              paddingBottom: Math.max(insets.bottom, 8),
            },
          ]}
        >
          {viewerState ? (
            <>
              <View style={styles.editorHeader}>
                <TouchableOpacity
                  style={styles.editorBackBtn}
                  onPress={() => setViewerState(null)}
                >
                  <Ionicons name="arrow-back" size={20} color="#0f172a" />
                </TouchableOpacity>
                <View style={{ flex: 1 }}>
                  <Text style={styles.editorTitle} numberOfLines={1}>
                    {viewerState.item.original_name}
                  </Text>
                  <Text style={styles.editorSubtitle}>
                    {viewerState.item.file_size_formatted} • {viewerState.kind.toUpperCase()}
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.editorExtBtn}
                  onPress={() => handleDownloadFile(viewerState.item)}
                >
                  <Ionicons name="download-outline" size={20} color={primaryColor} />
                </TouchableOpacity>
              </View>

              {settings.prevent_screenshot ? (
                <View style={[styles.antiScreenshotBanner, { marginHorizontal: 14, marginTop: 8, marginBottom: 4 }]}>
                  <Ionicons name="shield-checkmark" size={15} color="#b45309" />
                  <Text style={styles.antiScreenshotBannerText}>
                    Screenshot & rekam layar tidak diizinkan oleh admin
                  </Text>
                </View>
              ) : null}

              <View style={{ flex: 1 }}>
                {viewerState.kind === 'image' ? (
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
                      source={{ uri: viewerState.url }}
                      style={{ width: '100%', height: '100%', minHeight: 420 }}
                      resizeMode="contain"
                    />
                  </ScrollView>
                ) : viewerState.kind === 'video' ? (
                  <WebView
                    source={{
                      html: `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1"></head><body style="margin:0;padding:0;background:#000;display:flex;align-items:center;justify-content:center;height:100vh;"><video src="${viewerState.url}" controls autoplay playsinline style="width:100%;max-height:100vh;outline:none;"></video></body></html>`,
                    }}
                    style={{ flex: 1, backgroundColor: '#000000' }}
                    allowsInlineMediaPlayback
                    mediaPlaybackRequiresUserAction={false}
                    allowsFullscreenVideo
                    javaScriptEnabled
                    startInLoadingState
                    renderLoading={() => (
                      <View style={[styles.webViewLoading, { backgroundColor: '#000000' }]}>
                        <LiquidLogoLoader message="Memuat video..." />
                      </View>
                    )}
                  />
                ) : viewerState.kind === 'audio' ? (
                  <WebView
                    source={{
                      html: `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;padding:24px;background:#f8fafc;display:flex;flex-direction:column;align-items:center;justify-content:center;height:100vh;font-family:sans-serif;"><div style="font-weight:700;color:#0f172a;margin-bottom:16px;text-align:center;">${viewerState.item.original_name.replace(/</g, '&lt;')}</div><audio src="${viewerState.url}" controls autoplay style="width:100%;max-width:420px;"></audio></body></html>`,
                    }}
                    style={{ flex: 1, backgroundColor: '#f8fafc' }}
                    allowsInlineMediaPlayback
                    mediaPlaybackRequiresUserAction={false}
                    javaScriptEnabled
                  />
                ) : viewerState.kind === 'pdf' || viewerState.kind === 'office' ? (
                  <WebView
                    source={{
                      uri:
                        viewerState.kind === 'pdf' && Platform.OS === 'ios'
                          ? viewerState.url
                          : `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(
                              viewerState.url
                            )}`,
                    }}
                    style={{ flex: 1 }}
                    scalesPageToFit
                    nestedScrollEnabled
                    javaScriptEnabled
                    domStorageEnabled
                    startInLoadingState
                    renderLoading={() => (
                      <View style={styles.webViewLoading}>
                        <LiquidLogoLoader message="Memuat dokumen..." />
                      </View>
                    )}
                  />
                ) : viewerState.kind === 'text' || viewerState.kind === 'google' ? (
                  <WebView
                    source={{ uri: viewerState.url }}
                    style={{ flex: 1 }}
                    scalesPageToFit
                    nestedScrollEnabled
                    javaScriptEnabled
                    domStorageEnabled
                    thirdPartyCookiesEnabled
                    sharedCookiesEnabled
                    startInLoadingState
                    renderLoading={() => (
                      <View style={styles.webViewLoading}>
                        <LiquidLogoLoader message="Memuat dokumen..." />
                      </View>
                    )}
                  />
                ) : (
                  <View style={styles.viewerUnsupported}>
                    <Ionicons
                      name={getFileIcon(viewerState.item.original_name)}
                      size={56}
                      color={primaryColor}
                    />
                    <Text style={styles.viewerUnsupportedTitle}>
                      Format berkas tidak mendukung preview langsung
                    </Text>
                    <Text style={styles.viewerUnsupportedDesc}>
                      Unduh berkas untuk membukanya menggunakan aplikasi pendukung di perangkat Anda.
                    </Text>
                    <TouchableOpacity
                      style={[styles.previewPrimaryBtn, { backgroundColor: primaryColor, marginTop: 16, paddingHorizontal: 20 }]}
                      onPress={() => handleDownloadFile(viewerState.item)}
                    >
                      <Ionicons name="download-outline" size={18} color="#ffffff" />
                      <Text style={styles.previewPrimaryBtnText}>Unduh Berkas</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>

              {/* Viewer Bottom Action Bar: Copy URL, Open in Web, Share */}
              <View style={[styles.previewSecondaryRow, { paddingHorizontal: 14, paddingTop: 10, backgroundColor: '#ffffff', borderTopWidth: 1, borderTopColor: '#e2e8f0' }]}>
                <TouchableOpacity
                  style={styles.previewSecondaryBtn}
                  onPress={async () => {
                    const ok = await copyTextToClipboard(viewerState.url);
                    if (ok) {
                      Alert.alert('URL Disalin', 'Tautan berkas berhasil disalin ke clipboard.');
                    } else {
                      Alert.alert('Tautan Berkas', viewerState.url);
                    }
                  }}
                >
                  <Ionicons name="copy-outline" size={16} color="#334155" />
                  <Text style={styles.previewSecondaryBtnText}>Salin URL</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.previewSecondaryBtn, { backgroundColor: primaryColor, borderColor: primaryColor }]}
                  onPress={() => Linking.openURL(viewerState.url).catch(() => {})}
                >
                  <Ionicons name="globe-outline" size={16} color="#ffffff" />
                  <Text style={[styles.previewSecondaryBtnText, { color: '#ffffff' }]}>Buka di Web</Text>
                </TouchableOpacity>
                {!settings.prevent_screenshot ? (
                  <TouchableOpacity
                    style={styles.previewSecondaryBtn}
                    onPress={() => handleShareFile(viewerState.item)}
                  >
                    <Ionicons name="share-social-outline" size={16} color="#334155" />
                    <Text style={styles.previewSecondaryBtnText}>Bagikan</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            </>
          ) : null}
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  hubTabs: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    gap: 8,
  },
  hubTabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#f8fafc',
    gap: 5,
  },
  hubTabText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  hubTabTextActive: {
    color: '#ffffff',
  },
  breadcrumbBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  breadcrumbRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  breadcrumbItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    paddingVertical: 4,
    gap: 4,
  },
  breadcrumbText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748b',
  },
  actionBtnsRight: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
    gap: 6,
    marginLeft: 8,
  },
  newFolderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    gap: 4,
  },
  newFolderText: {
    fontSize: 11,
    fontWeight: '700',
  },
  uploadSmallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    gap: 4,
  },
  uploadSmallText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#ffffff',
  },
  categoryScrollWrap: {
    backgroundColor: '#ffffff',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  categoryScroll: {
    paddingHorizontal: 16,
    gap: 8,
  },
  catChip: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#f8fafc',
  },
  catChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  loadingBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContent: {
    padding: 16,
  },
  foldersSection: {
    marginBottom: 12,
  },
  sectionSmallTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#64748b',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  folderGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  folderCard: {
    width: '48.5%',
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  folderCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  folderIconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  folderTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
  },
  folderMeta: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 2,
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
    width: 46,
    height: 46,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  thumbnailImg: {
    width: 46,
    height: 46,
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
    gap: 6,
  },
  storageChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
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
  catBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  catBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  fileMeta: {
    fontSize: 11,
    color: '#64748b',
  },
  folderTagText: {
    fontSize: 11,
    color: '#d97706',
    fontWeight: '600',
    marginTop: 2,
  },
  descText: {
    fontSize: 12,
    color: '#475569',
    marginTop: 2,
  },
  uploaderText: {
    fontSize: 11,
    color: '#94a3b8',
    marginTop: 3,
  },
  fileActionsCol: {
    marginLeft: 8,
    alignItems: 'center',
  },
  downloadBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#f1f5f9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  googleBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    borderRadius: 14,
    padding: 14,
    marginBottom: 14,
  },
  googleBannerTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#1e40af',
  },
  googleBannerSub: {
    fontSize: 11,
    color: '#1d4ed8',
    marginTop: 2,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    padding: 20,
  },
  modalBox: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 20,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 14,
  },
  folderLocationHint: {
    fontSize: 12,
    fontWeight: '600',
    color: '#00628d',
    backgroundColor: '#f0f9ff',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    marginBottom: 12,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
    marginBottom: 6,
  },
  textInput: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0f172a',
    marginBottom: 14,
    backgroundColor: '#f8fafc',
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 4,
  },
  cancelBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#f1f5f9',
  },
  cancelBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569',
  },
  saveBtn: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
  },
  saveBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#ffffff',
  },
  previewModalBox: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 20,
    maxHeight: '88%',
  },
  previewHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 14,
    gap: 10,
  },
  previewTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
  },
  previewCloseIconBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewImageContainer: {
    width: '100%',
    height: 210,
    borderRadius: 14,
    backgroundColor: '#f1f5f9',
    overflow: 'hidden',
    marginBottom: 14,
  },
  previewFullImage: {
    width: '100%',
    height: '100%',
  },
  previewIconHero: {
    width: 88,
    height: 88,
    borderRadius: 22,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 14,
  },
  previewMetaCard: {
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 16,
    gap: 6,
  },
  previewMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  previewMetaLabel: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '600',
  },
  previewMetaValue: {
    fontSize: 12,
    color: '#0f172a',
    fontWeight: '700',
    flexShrink: 1,
    textAlign: 'right',
  },
  previewActionsCol: {
    gap: 10,
  },
  previewPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 12,
  },
  previewPrimaryBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
  previewSecondaryRow: {
    flexDirection: 'row',
    gap: 10,
  },
  previewSecondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: '#f1f5f9',
  },
  previewSecondaryBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
  },
  editorHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    gap: 8,
  },
  editorBackBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  editorTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a',
  },
  editorSubtitle: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '600',
  },
  editorModeGroup: {
    flexDirection: 'row',
    backgroundColor: '#f1f5f9',
    borderRadius: 8,
    padding: 2,
  },
  editorModeBtn: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 6,
  },
  editorModeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  editorExtBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#f8fafc',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  webViewLoading: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  antiScreenshotBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#fef3c7',
    borderWidth: 1,
    borderColor: '#fde68a',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 12,
  },
  antiScreenshotBannerText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    color: '#92400e',
  },
  tapToPreviewPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 8,
    marginBottom: 4,
  },
  tapToPreviewText: {
    fontSize: 12,
    fontWeight: '700',
  },
  viewerUnsupported: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 28,
  },
  viewerUnsupportedTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
    marginTop: 14,
    textAlign: 'center',
  },
  viewerUnsupportedDesc: {
    fontSize: 13,
    color: '#64748b',
    marginTop: 6,
    textAlign: 'center',
    lineHeight: 19,
  },
});
