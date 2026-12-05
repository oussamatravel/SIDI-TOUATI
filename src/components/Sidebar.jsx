import React, { useState } from 'react';
import { 
  LayoutDashboard, 
  Users, 
  CalendarCheck, 
  BookOpen, 
  UserCircle,
  Menu,
  X,
  Shield,
  RefreshCw,
  MessageSquare,
  FileText,
  CreditCard,
  Download,
  Moon,
  Sun,
  UserX
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const Sidebar = ({
  activeTab,
  setActiveTab,
  unreadMessagesCount = 0,
  pendingAbandonsCount = 0,
  installPrompt,
  onInstallClick,
  darkMode = false,
  setDarkMode = () => {}
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const { role, user } = useAuth();

  const menuItems = role === 'accountant'
    ? [
        { id: 'dashboard', label: 'لوحة المحاسبة', icon: LayoutDashboard },
        { id: 'subscriptions', label: 'الاشتراكات والمداخيل', icon: CreditCard },
        { id: 'students', label: 'طلاب الفرع', icon: Users },
        { id: 'messages', label: 'الرسائل', icon: MessageSquare },
      ]
    : [
        { id: 'dashboard', label: 'لوحة التحكم', icon: LayoutDashboard },
        { id: 'students', label: 'الطلاب', icon: Users },
        { id: 'attendance', label: 'الحضور', icon: CalendarCheck },
        { id: 'memorization', label: 'التسميع', icon: BookOpen },
        { id: 'review', label: 'المراجعة', icon: RefreshCw },
        { id: 'exams', label: 'الامتحانات', icon: FileText },
        { id: 'subscriptions', label: 'الاشتراكات', icon: CreditCard },
        { id: 'messages', label: 'الرسائل', icon: MessageSquare },
        { id: 'parents', label: 'بوابة الوالدين', icon: UserCircle },
      ];

  // Dedicated tab for abandoned candidates (Admin / Super Admin only)
  if (role === 'admin') {
    menuItems.push({ id: 'abandoned', label: 'المنقطعون (طلبات الحذف)', icon: UserX });
  }

  // Add Admin item only for admin or supervisor role
  if (role === 'admin' || role === 'supervisor') {
    menuItems.push({ id: 'admin', label: role === 'admin' ? 'الإدارة العامة' : 'الأساتذة', icon: Shield });
  }

  return (
    <>
      {/* Mobile Menu Button */}
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="lg:hidden fixed top-4 right-4 z-50 p-2 bg-primary text-white rounded-md relative"
      >
        {isOpen ? <X size={24} /> : <Menu size={24} />}
        {!isOpen && unreadMessagesCount > 0 && (
          <span className="absolute -top-1 -right-1 flex h-3 w-3">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500 border border-white"></span>
          </span>
        )}
      </button>

      {/* Backdrop */}
      {isOpen && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-50 z-40 lg:hidden"
          onClick={() => setIsOpen(false)}
        />
      )}

      {/* Sidebar Content */}
      <aside className={`
        fixed inset-y-0 right-0 z-40 w-64 bg-white shadow-xl transform transition-transform duration-300 ease-in-out
        ${isOpen ? 'translate-x-0' : 'translate-x-full'}
        lg:translate-x-0 lg:static lg:inset-0
      `}>
        <div className="h-full flex flex-col">
          <div className="p-6 bg-primary text-white">
            <h1 className="text-2xl font-bold text-center">معلم القرآن</h1>
            <p className="text-xs text-center opacity-85 mt-1 font-bold">
              {role === 'admin'
                ? 'المدير العام (Super Admin)'
                : role === 'accountant'
                  ? `محاسب فرع: ${Array.isArray(user?.branches) && user.branches.length > 0 ? user.branches.join('، ') : (user?.branch || '')}`
                  : role === 'supervisor'
                    ? 'مشرف تربوي'
                    : 'الأستاذ المعلم'}
            </p>
          </div>

          <nav className="flex-1 p-4 space-y-2 overflow-y-auto">
            {menuItems.map((item) => (
              <button
                key={item.id}
                onClick={() => {
                  setActiveTab(item.id);
                  setIsOpen(false);
                }}
                className={`
                  w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all
                  ${activeTab === item.id 
                    ? 'bg-primary text-white shadow-md' 
                    : 'text-gray-600 hover:bg-green-50 hover:text-primary'}
                `}
              >
                <item.icon size={20} />
                <span className="font-medium flex-1 text-right">{item.label}</span>
                {item.id === 'messages' && unreadMessagesCount > 0 && (
                  <span className="bg-red-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
                    {unreadMessagesCount}
                  </span>
                )}
                {item.id === 'abandoned' && pendingAbandonsCount > 0 && (
                  <span className="bg-rose-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-full animate-pulse">
                    {pendingAbandonsCount}
                  </span>
                )}
              </button>
            ))}
          </nav>

          <div className="p-4 border-t text-center text-xs text-gray-400">
            {/* Dark Mode Quick Switch */}
            <button
              type="button"
              onClick={() => setDarkMode(!darkMode)}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all mb-3 border ${
                darkMode 
                  ? 'bg-slate-800/90 hover:bg-slate-800 text-amber-300 border-amber-500/30 shadow-sm' 
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
              }`}
              title={darkMode ? "التبديل إلى الوضع النهاري" : "التبديل إلى الوضع الليلي الداكن"}
            >
              <span className="flex items-center gap-2">
                {darkMode ? <Moon size={16} className="text-amber-400" /> : <Sun size={16} className="text-amber-600" />}
                <span>{darkMode ? 'الوضع الليلي (مفعّل)' : 'الوضع النهاري (فاتح)'}</span>
              </span>
              <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                darkMode ? 'bg-amber-400/20 text-amber-300' : 'bg-slate-200 text-slate-700'
              }`}>
                {darkMode ? 'داكن 🌙' : 'فاتح ☀️'}
              </span>
            </button>

            <button 
              onClick={onInstallClick}
              className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-green-500 to-green-600 text-white px-4 py-3 rounded-xl mb-4 shadow hover:shadow-lg transition-all text-sm font-bold animate-pulse"
            >
              <Download size={18} />
              تثبيت التطبيق
            </button>
            نسخة المعلم v1.0
          </div>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
