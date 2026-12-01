import type { User, Status, UserToLogin, UserToRegister, Response } from "~/types/models"
import { clearVideoPlaybackMemory } from "~/utils/fancybox-video-close"

export const useUserStore = defineStore("userStore", () => {
    // 状态
    const user = ref<User | null>(null);
    const status = ref<Status | null>(null);
    const isLogin = ref<boolean>(false);
    const token = ref<string>("");
    const toast = useToast()

    // 设置用户状态
    const setUserStatus = (newStatus: Status) => {
        status.value = newStatus as any;
        const list = (newStatus as any).users || (newStatus as any).Users || []
        const u = list.find((it: any) => (it.user_id ?? it.id ?? it.ID) === (user.value as any)?.userid)
        if (u) {
            const previous = (user.value || {}) as any
            user.value = {
                ...previous,
                userid: u.user_id ?? u.id ?? u.ID,
                id: u.id ?? u.user_id ?? u.ID,
                username: u.username ?? u.Username,
                is_admin: u.is_admin ?? u.IsAdmin,
                avatar_url: u.avatar_url ?? u.AvatarURL ?? previous.avatar_url,
                email: u.email ?? u.Email ?? previous.email,
                voce_chat_email: u.voce_chat_email ?? u.VoceChatEmail ?? previous.voce_chat_email,
                voce_chat_notification_enabled: u.voce_chat_notification_enabled ?? u.VoceChatNotificationEnabled ?? previous.voce_chat_notification_enabled ?? false,
                commonTags: previous.commonTags ?? [],
                total_messages: (newStatus as any).personal_messages ?? previous.total_messages ?? 0
            } as any
            isLogin.value = true
        }
    }

    // 清除用户状态
    const clearUserStatus = (options: { clearVideoPlayback?: boolean } = {}) => {
        status.value = null;
        user.value = null;
        isLogin.value = false;
        token.value = "";
        if (options.clearVideoPlayback) clearVideoPlaybackMemory();
    }

    // 注册
    const register = async (userToRegister: UserToRegister) => {
        const response = await postRequest<any>("register", userToRegister, {
            credentials: 'include'
        });
        if (!response || response.code !== 1) {
            console.log("注册失败");
            toast.add({
                title: "注册失败",
                description: response?.msg,
                icon: "i-fluent-error-circle-16-filled",
                color: "error",
                duration: 2000,
            });
            return false;
        }

        return response.code === 1;
    };

    // 登录
    const login = async (userToLogin: UserToLogin) => {
        const response = await postRequest<User>("login", userToLogin, {
            credentials: 'include'
        });
        if (!response || response.code !== 1) {
            console.log("登录失败");
            toast.add({
                title: "登录失败",
                description: response?.msg,
                icon: "i-fluent-error-circle-16-filled",
                color: "error",
                duration: 2000,
            });
            return false;
        }

        if (response && response.code === 1 && response.data) {
            const u: any = response.data as any
            user.value = {
                userid: u.id ?? u.ID ?? u.user_id,
                username: u.username ?? u.Username,
                is_admin: u.is_admin ?? u.IsAdmin,
                avatar_url: u.avatar_url ?? u.AvatarURL,
                description: u.description ?? u.Description,
                email: u.email ?? u.Email,
                email_verified: u.email_verified ?? u.EmailVerified,
                voce_chat_email: u.voce_chat_email ?? u.VoceChatEmail,
                commonTags: Array.isArray(u.commonTags) ? u.commonTags : [],
                voce_chat_notification_enabled: u.voce_chat_notification_enabled ?? u.VoceChatNotificationEnabled ?? false
            } as any
            token.value = u.token ?? u.Token ?? token.value
            isLogin.value = true;
            await getStatus();
            return true;
        }

        return false;
    }

    // 获取状态
    const getStatus = async (silentToast: boolean = false) => {
        const response = await getRequest<Status>("status", undefined, {
            credentials: 'include',
            silent: silentToast
        });
        if (!response || response.code !== 1) {
            console.log("获取系统信息失败");
            if (!silentToast) {
                toast.add({
                    title: "获取系统信息失败",
                    description: response?.msg,
                    icon: "i-fluent-error-circle-16-filled",
                    color: "error",
                    duration: 2000,
                });
            }
            return false;
        }

        if (response && response.code === 1 && response.data) {
            setUserStatus(response.data);
            return response.data;
        }
        return null;
    }

    // 获取当前登录用户信息
    const getUser = async (showToast: boolean = false) => {
        const response = await getRequest<User>("user", undefined, {
            credentials: 'include',
            silent: !showToast
        });
        if (!response || response.code !== 1) {
            if (showToast) {
                console.log("获取用户信息失败");
                toast.add({
                    title: "当前用户未登录",
                    description: response?.msg,
                    icon: "i-fluent-error-circle-16-filled",
                    color: "error",
                    duration: 2000,
                });
            }
            clearUserStatus();
            return false;
        }

        if (response && response.code === 1 && response.data) {
            const u: any = response.data as any
            user.value = {
                userid: u.id ?? u.ID ?? u.user_id,
                username: u.username ?? u.Username,
                is_admin: u.is_admin ?? u.IsAdmin,
                avatar_url: u.avatar_url ?? u.AvatarURL,
                description: u.description ?? u.Description,
                email: u.email ?? u.Email,
                email_verified: u.email_verified ?? u.EmailVerified,
                voce_chat_email: u.voce_chat_email ?? u.VoceChatEmail,
                commonTags: Array.isArray(u.commonTags) ? u.commonTags : [],
                voce_chat_notification_enabled: u.voce_chat_notification_enabled ?? u.VoceChatNotificationEnabled ?? false
            } as any
            isLogin.value = true;
            await getStatus();
            return true;
        }
        return false;
    }

    // 退出登录
    const logout = async () => {
        const response = await postRequest("user/logout", {}, {
            credentials: 'include'
        });
        if (!response || response.code !== 1) return false;
        clearUserStatus({ clearVideoPlayback: true });
        return true;
    }

    const checkLoginStatus = async () => {
        try {
            const ok = await getUser();
            if (ok) return true;
            clearUserStatus();
            return false;
        } catch (error) {
            console.error('检查登录状态失败:', error);
            clearUserStatus();
            return false;
        }
    }

    const fetchUserInfo = async () => getUser()

    return {
        user,
        status,
        isLogin,
        token,
        register,
        login,
        getStatus,
        logout,
        getUser,
        fetchUserInfo,
        setUserStatus,
        clearUserStatus,
        checkLoginStatus
    }
}, {
    persist: {
        pick: ["user", "isLogin", "token"],
    }
})
