import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DashboardScreen } from '../screens/dashboard/DashboardScreen';
import { ClockInScreen } from '../screens/attendance/ClockInScreen';
import { ClientsScreen } from '../screens/clients/ClientsScreen';
import { ProjectsScreen } from '../screens/projects/ProjectsScreen';
import { TasksScreen } from '../screens/tasks/TasksScreen';
import { FilesScreen } from '../screens/files/FilesScreen';
import { SettingsScreen } from '../screens/settings/SettingsScreen';
import { MessagesListScreen } from '../screens/messages/MessagesListScreen';
import { BottomTabParamList } from '../types/index';
import { usePlatformStore, getProjectLabels } from '../store/usePlatformStore';
import { useMessageStore } from '../store/useMessageStore';

const Tab = createBottomTabNavigator<BottomTabParamList>();

export const TabNavigator = () => {
  const settings = usePlatformStore((s) => s.settings);
  const { chatDisplayMode, totalUnread, isBackendAvailable } = useMessageStore();
  const primaryColor = settings.primary_color || '#00628d';
  const projectLabels = getProjectLabels(settings);
  const insets = useSafeAreaInsets();
  const bottomPadding = Math.max(insets.bottom, 8);
  const showMessagesTab =
    settings.enable_personal_chat === true && isBackendAvailable && chatDisplayMode === 'tab';

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: primaryColor,
        tabBarInactiveTintColor: '#94a3b8',
        tabBarStyle: {
          backgroundColor: '#ffffff',
          borderTopColor: '#f1f5f9',
          borderTopWidth: 1,
          height: 54 + bottomPadding,
          paddingBottom: bottomPadding,
          paddingTop: 8,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
        },
        tabBarIcon: ({ focused, color, size }) => {
          let iconName: keyof typeof Ionicons.glyphMap;

          switch (route.name) {
            case 'Dashboard':
              iconName = focused ? 'home' : 'home-outline';
              break;
            case 'ClockIn':
              iconName = focused ? 'finger-print' : 'finger-print-outline';
              break;
            case 'Clients':
              iconName = focused ? 'business' : 'business-outline';
              break;
            case 'Projects':
              iconName = focused ? 'briefcase' : 'briefcase-outline';
              break;
            case 'Tasks':
              iconName = focused ? 'checkbox' : 'checkbox-outline';
              break;
            case 'Messages':
              iconName = focused ? 'chatbubbles' : 'chatbubbles-outline';
              break;
            case 'Files':
              iconName = focused ? 'folder' : 'folder-outline';
              break;
            case 'Settings':
              iconName = focused ? 'settings' : 'settings-outline';
              break;
            default:
              iconName = 'ellipse';
          }

          return <Ionicons name={iconName} size={22} color={color} />;
        },
      })}
    >
      <Tab.Screen
        name="Dashboard"
        component={DashboardScreen}
        options={{ tabBarLabel: 'Beranda' }}
      />
      {settings.show_attendance !== false && (
        <Tab.Screen
          name="ClockIn"
          component={ClockInScreen}
          options={{ tabBarLabel: 'Presensi' }}
        />
      )}
      <Tab.Screen
        name="Clients"
        component={ClientsScreen}
        options={{ tabBarLabel: projectLabels.clientSingular }}
      />
      <Tab.Screen
        name="Projects"
        component={ProjectsScreen}
        options={{ tabBarLabel: projectLabels.singular }}
      />
      <Tab.Screen
        name="Tasks"
        component={TasksScreen}
        options={{ tabBarLabel: projectLabels.taskSingular }}
      />
      {showMessagesTab && (
        <Tab.Screen
          name="Messages"
          component={MessagesListScreen}
          options={{
            tabBarLabel: 'Pesan',
            tabBarBadge: totalUnread > 0 ? (totalUnread > 99 ? '99+' : totalUnread) : undefined,
          }}
        />
      )}
      <Tab.Screen
        name="Files"
        component={FilesScreen}
        options={{ tabBarLabel: 'Dokumen' }}
      />
      <Tab.Screen
        name="Settings"
        component={SettingsScreen}
        options={{ tabBarLabel: 'Setelan' }}
      />
    </Tab.Navigator>
  );
};
