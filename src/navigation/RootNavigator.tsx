import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuthStore } from '../store/useAuthStore';
import { LoginScreen } from '../screens/auth/LoginScreen';
import { TabNavigator } from './TabNavigator';
import { ClientDetailScreen } from '../screens/clients/ClientDetailScreen';
import { ProjectDetailScreen } from '../screens/projects/ProjectDetailScreen';
import { TaskDetailScreen } from '../screens/tasks/TaskDetailScreen';
import { AttendanceHistoryScreen } from '../screens/attendance/AttendanceHistoryScreen';
import { NotificationsScreen } from '../screens/notifications/NotificationsScreen';
import { ProfileScreen } from '../screens/settings/ProfileScreen';
import { WorkspaceHubScreen } from '../screens/workspace/WorkspaceHubScreen';
import { MessagesListScreen } from '../screens/messages/MessagesListScreen';
import { DirectChatScreen } from '../screens/messages/DirectChatScreen';
import { UserRoleManagementScreen } from '../screens/admin/UserRoleManagementScreen';
import { RootStackParamList } from '../types/index';

const Stack = createNativeStackNavigator<RootStackParamList>();

export const RootNavigator = () => {
  const { isAuthenticated } = useAuthStore();

  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      {!isAuthenticated ? (
        <Stack.Screen name="Auth" component={LoginScreen} />
      ) : (
        <>
          <Stack.Screen name="Main" component={TabNavigator} />
          <Stack.Screen name="ClientDetail" component={ClientDetailScreen} />
          <Stack.Screen name="ProjectDetail" component={ProjectDetailScreen} />
          <Stack.Screen name="TaskDetail" component={TaskDetailScreen} />
          <Stack.Screen name="AttendanceHistory" component={AttendanceHistoryScreen} />
          <Stack.Screen name="Notifications" component={NotificationsScreen} />
          <Stack.Screen name="Profile" component={ProfileScreen} />
          <Stack.Screen name="WorkspaceHub" component={WorkspaceHubScreen} />
          <Stack.Screen name="MessagesList" component={MessagesListScreen} />
          <Stack.Screen name="DirectChat" component={DirectChatScreen} />
          <Stack.Screen name="UserRoleManagement" component={UserRoleManagementScreen} />
        </>
      )}
    </Stack.Navigator>
  );
};
