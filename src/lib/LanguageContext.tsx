import React, { createContext, useContext, useState, ReactNode } from 'react';

type Language = 'zh' | 'en';

const translations = {
  zh: {
    appName: '附近的 TA',
    tagline: '几何平衡美学。近场社交，纯粹体验。',
    startExplore: '开始探索',
    chats: '消息',
    discovery: '发现',
    me: '我',
    explore: '探索',
    nearby: '附近',
    profile: '个人',
    login: '登录',
    register: '注册',
    anonymous: '匿名访客',
    email: '邮箱',
    password: '密码',
    nickName: '昵称',
    avatar: '头像',
    save: '保存',
    cancel: '取消',
    editProfile: '修改资料',
    signOut: '退出登录',
    nearbyUsers: '附近的人',
    activeCoverage: '覆盖范围',
    locationTip: '你正在向周围 5 公里内的用户广播。',
    send: '发送',
    typeMessage: '输入消息...',
    online: '在线',
    offline: '离线',
    away: '距离',
    verified: '已认证',
    startGroup: '发起群聊',
    groupName: '群名称',
    requestLocation: '建议开启地理位置，发现更多附近的精彩',
    requestFile: '该操作需要访问您的相册或文件',
    switchLang: 'Language / 语言'
  },
  en: {
    appName: 'Nearby',
    tagline: 'Geometric Balance. Pure Proximity Social.',
    startExplore: 'Start Exploring',
    chats: 'Chats',
    discovery: 'Nearby',
    me: 'Me',
    explore: 'Explore',
    nearby: 'Nearby',
    profile: 'Profile',
    login: 'Login',
    register: 'Register',
    anonymous: 'Guest',
    email: 'Email',
    password: 'Password',
    nickName: 'Nickname',
    avatar: 'Avatar',
    save: 'Save',
    cancel: 'Cancel',
    editProfile: 'Edit Profile',
    signOut: 'Sign Out',
    nearbyUsers: 'Nearby Spirits',
    activeCoverage: 'Active Coverage',
    locationTip: 'You are visible within 5km radius.',
    send: 'Send',
    typeMessage: 'Message...',
    online: 'Online',
    offline: 'Offline',
    away: 'Away',
    verified: 'Verified',
    startGroup: 'Start Group',
    groupName: 'Group Name',
    requestLocation: 'Please enable location to find nearby users',
    requestFile: 'Requires access to your files or photo library',
    switchLang: '语言 / Language'
  }
};

interface LanguageContextType {
  lang: Language;
  setLang: (lang: Language) => void;
  t: (key: keyof typeof translations['zh']) => string;
}

const LanguageContext = createContext<LanguageContextType | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Language>('zh');

  const t = (key: keyof typeof translations['zh']) => {
    return translations[lang][key] || key;
  };

  return (
    <LanguageContext.Provider value={{ lang, setLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (!context) throw new Error('useLanguage must be used within LanguageProvider');
  return context;
};
