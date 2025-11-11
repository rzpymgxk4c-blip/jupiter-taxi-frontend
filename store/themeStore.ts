import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type Theme = 'light' | 'dark';

interface ThemeStore {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
  loadTheme: () => Promise<void>;
}

export const useThemeStore = create<ThemeStore>((set, get) => ({
  theme: 'light',
  
  setTheme: async (theme: Theme) => {
    set({ theme });
    try {
      await AsyncStorage.setItem('app_theme', theme);
    } catch (error) {
      console.error('Error saving theme:', error);
    }
  },
  
  toggleTheme: () => {
    const currentTheme = get().theme;
    const newTheme: Theme = currentTheme === 'light' ? 'dark' : 'light';
    get().setTheme(newTheme);
  },
  
  loadTheme: async () => {
    try {
      const savedTheme = await AsyncStorage.getItem('app_theme');
      if (savedTheme === 'light' || savedTheme === 'dark') {
        set({ theme: savedTheme });
      }
    } catch (error) {
      console.error('Error loading theme:', error);
    }
  },
}));

// Theme Colors
export const lightTheme = {
  background: '#F0F0F0',  // Softer gray background
  surface: '#F8F8F8',      // Off-white instead of pure white
  primary: '#4CAF50',
  secondary: '#2196F3',
  error: '#FF5722',
  warning: '#FF9800',
  text: '#2C2C2C',         // Slightly softer black
  textSecondary: '#5A5A5A', // Softer gray
  textTertiary: '#909090',
  border: '#D8D8D8',       // Softer border
  cardBorder: '#4CAF50',
  shadow: '#000000',
  inactive: '#B8B8B8',     // Softer inactive color
  badge: {
    blue: '#2196F3',
    green: '#4CAF50',
    orange: '#FF9800',
    red: '#FF5722',
  },
};

export const darkTheme = {
  background: '#121212',
  surface: '#1E1E1E',
  primary: '#66BB6A',
  secondary: '#42A5F5',
  error: '#EF5350',
  warning: '#FFA726',
  text: '#FFFFFF',
  textSecondary: '#B0B0B0',
  textTertiary: '#808080',
  border: '#333333',
  cardBorder: '#66BB6A',
  shadow: '#000000',
  inactive: '#555555',
  badge: {
    blue: '#42A5F5',
    green: '#66BB6A',
    orange: '#FFA726',
    red: '#EF5350',
  },
};

export const getThemeColors = (theme: Theme) => {
  return theme === 'light' ? lightTheme : darkTheme;
};
