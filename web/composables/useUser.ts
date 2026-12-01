import type { UserToRegister, UserToLogin } from '~/types/models';
import { useUserStore } from '~/store/user';

export const useUser = () => {
    const userStore = useUserStore();
    const toast = useToast()
    const router = useRouter()

    let loginCheckInterval: number | undefined

    // 添加状态检查函数
    const checkLoginStatus = async () => {
        const status = await userStore.getStatus(true);
        if (status) {
            userStore.setUserStatus(status);
        }
        return status;
    }

    const register = async (userToRegister: UserToRegister) => {
        const response = await userStore.register(userToRegister);
        if (response) {
            toast.add({
                title: '申请已提交',
                description: '请等待管理员审核后再登录',
                icon: 'i-fluent-checkmark-starburst-16-filled',
                color: 'success',
                duration: 1000,
            });
        }
    }

    const login = async (userToLogin: UserToLogin) => {
        const response = await userStore.login(userToLogin);
        if (response) {
            await checkLoginStatus();
            toast.add({
                title: '登录成功',
                description: '欢迎回来！',
                icon: 'i-fluent-checkmark-starburst-16-filled',
                color: 'success',
                duration: 1000,
            });
            // 页面自行决定跳转（登录页处理 redirect->/status）
        }
    }

    const logout = async () => {
        const ok = await userStore.logout()
        if (!ok) {
            toast.add({
                title: '注销失败',
                description: '服务器未确认退出，请稍后重试',
                icon: 'i-fluent-error-circle-16-filled',
                color: 'error',
                duration: 2000,
            });
            return false
        }
        toast.add({
            title: '注销成功',
            description: '欢迎再次使用！',
            icon: 'i-fluent-checkmark-starburst-16-filled',
            color: 'success',
            duration: 1000,
        });
        router.push('/')
        return true
    }

    const getStatus = async () => {
        return await checkLoginStatus();
    }

    // 初始化时检查登录状态
    onMounted(async () => {
        await checkLoginStatus();

        loginCheckInterval = window.setInterval(async () => {
            try {
                await checkLoginStatus();
            } catch {}
        }, 60 * 1000);
    })

    onBeforeUnmount(() => {
        if (loginCheckInterval) window.clearInterval(loginCheckInterval)
    })

    return {
        register,
        login,
        logout,
        getStatus,
    }
}
