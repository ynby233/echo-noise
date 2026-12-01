<template>
  <div 
    class="image-hosting-popup fixed z-[5000] rounded-lg shadow-lg p-4"
    :class="{ 'is-dark': isContentDark }"
    :style="getPopupPosition"
    @mousedown="startDrag"
    @touchstart="startDrag"
  >
    <div class="flex justify-between items-center mb-3">
      <h3 class="text-lg font-medium">图床上传</h3>
      <button
        type="button"
        class="ih-close-btn nw-action-btn nw-tooltip-anchor"
        data-tooltip="关闭"
        aria-label="关闭"
        @click="$emit('close')"
      >
        <UIcon name="i-heroicons-x-mark" class="w-4 h-4" />
      </button>
    </div>
    
    <div class="mb-4">
      <div class="image-host-tabs mb-3">
        <button
          type="button"
          class="image-host-btn nw-action-btn nw-action-btn--label"
          :class="{ 'nw-action-btn--primary': selectedHost === 'github' }"
          @click="selectedHost = 'github'"
        >
          Github
        </button>
        <button
          type="button"
          class="image-host-btn nw-action-btn nw-action-btn--label"
          :class="{ 'nw-action-btn--primary': selectedHost === 'lskypro' }"
          @click="selectedHost = 'lskypro'"
        >
          兰空图床
        </button>
        <button
          type="button"
          class="image-host-btn nw-action-btn nw-action-btn--label"
          :class="{ 'nw-action-btn--primary': selectedHost === 'custom' }"
          @click="selectedHost = 'custom'"
        >
          自定义
        </button>
      </div>
      
      <!-- GitHub 配置 -->
      <div v-if="selectedHost === 'github'" class="space-y-2 mb-3">
        <UInput class="w-full"
          v-model="githubToken" 
          placeholder="GitHub Token" 
          size="sm"
          type="password"
        />
        <UInput class="w-full"
          v-model="githubRepo" 
          placeholder="仓库名 (用户名/仓库)" 
          size="sm"
        />
        <UInput class="w-full"
          v-model="githubBranch" 
          placeholder="分支名 (默认: main)" 
          size="sm"
        />
        <UInput class="w-full"
          v-model="githubPath" 
          placeholder="存储路径 (默认: images/)" 
          size="sm"
        />
        <!-- 修改后的CDN配置 -->
        <div class="flex items-center gap-2">
          <USwitch v-model="enableCDN" />
          <span class="text-sm">启用CDN加速</span>
        </div>
        <UInput class="w-full"
          v-if="enableCDN"
          v-model="cdnDomain" 
          placeholder="输入CDN域名 (如: cdn.example.com)"
          size="sm"
        />
      </div>
      <div v-if="selectedHost === 'lskypro'" class="space-y-2 mb-3">
        <UInput class="w-full"
          v-model="lskyApiUrl"
          placeholder="兰空上传接口 (如: https://img.example.com/api/v1/upload)"
          size="sm"
        />
        <UInput class="w-full"
          v-model="lskyToken"
          placeholder="兰空 Token"
          size="sm"
          type="password"
        />
      </div>
      <div v-if="selectedHost === 'custom'" class="space-y-2 mb-3">
        <UInput class="w-full"
          v-model="customApiUrl"
          placeholder="自定义上传接口 URL"
          size="sm"
        />
        <USelect class="w-full"
          v-model="customMethod"
          :items="customMethodOptions"
          size="sm"
        />
        <UInput class="w-full"
          v-model="customFileField"
          placeholder="文件字段名 (默认: file)"
          size="sm"
        />
        <UInput class="w-full"
          v-model="customUrlPath"
          placeholder="返回图片URL路径 (默认: data.url)"
          size="sm"
        />
        <UTextarea class="w-full"
          v-model="customHeaders"
          :rows="3"
          placeholder='请求头 JSON (可选，例如 {"Authorization":"Bearer xxx"})'
          size="sm"
        />
      </div>
      
      <!-- 保存配置按钮 - 移到这里，让它在任何配置下都显示 -->
      <div class="flex justify-end gap-2 mt-2 mb-3">
        <UButton
          color="warning"
          variant="soft"
          size="sm"
          icon="i-heroicons-signal"
          :loading="isTestingConnection"
          @click="testConnection"
        >
          测试连接
        </UButton>
        <UButton 
          color="success"
          variant="solid" 
          size="sm" 
          icon="i-heroicons-check" 
          @click="saveConfig"
        >
          保存配置
        </UButton>
      </div>
      
      <div class="image-drop-zone flex flex-col items-center justify-center border-2 border-dashed rounded-lg p-4 cursor-pointer transition-colors"
           @click="triggerFileInput"
           @dragover.prevent="isDragging = true"
           @dragleave.prevent="isDragging = false"
           @drop.prevent="handleFileDrop"
           :class="{ 'border-blue-400': isDragging }"
      >
        <input
          ref="fileInput"
          type="file"
          accept="image/*"
          @change="handleFileSelect"
          class="hidden"
        />
        <UIcon 
          v-if="!isUploading && !previewUrl" 
          name="i-heroicons-cloud-arrow-up" 
          class="image-drop-icon w-10 h-10 mb-2"
        />
        <img 
          v-if="previewUrl && !isUploading" 
          :src="previewUrl" 
          class="max-h-32 max-w-full mb-2 rounded" 
        />
        <UProgress 
          v-if="isUploading" 
          :model-value="uploadProgress"
          color="info"
          class="w-full mb-2" 
        />
        <p v-if="!isUploading && !previewUrl" class="image-helper-text text-sm">
          点击或拖拽图片到此处上传
        </p>
        <p v-if="isUploading" class="image-helper-text text-sm">
          上传中... {{ uploadProgress }}%
        </p>
      </div>
      
      <!-- 添加明确的上传按钮 -->
      <div v-if="previewUrl && !isUploading && !uploadedUrl" class="flex justify-end mt-2">
        <UButton 
          color="info"
          variant="solid" 
          size="sm" 
          icon="i-heroicons-cloud-arrow-up" 
          @click="startUpload"
        >
          开始上传
        </UButton>
      </div>
      
      <div v-if="errorMessage" class="mt-2 text-red-400 text-sm">
        {{ errorMessage }}
      </div>
         
      <div v-if="uploadedUrl" class="mt-2">
        <div class="image-url-row flex items-center gap-2 p-2 rounded">
          <input 
            type="text" 
            :value="uploadedUrl" 
            readonly 
            class="image-url-input bg-transparent flex-1 text-sm outline-none"
          />
          <UButton 
            icon="i-heroicons-clipboard" 
            color="neutral"
            variant="ghost" 
            size="xs" 
            @click="copyToClipboard(uploadedUrl)" 
          />
        </div>
        <div class="flex justify-end mt-2">
          <UButton 
            color="info"
            variant="solid" 
            size="sm" 
            @click="insertImage" 
          >
            插入图片
          </UButton>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, inject, type CSSProperties, type Ref } from 'vue';
import { useToast, useRuntimeConfig } from '#imports';
import { writeClipboardText } from '~/utils/clipboard';

// 修改 position 属性定义
const props = defineProps({
  position: {
    type: Object,
    required: true,
    default: () => ({ x: 0, y: 0 })
  },
  editorRef: {
    type: Object,
    required: false,
    default: null
  }
});

// 添加弹窗位置计算
const getPopupPosition = computed<CSSProperties>(() => {
  if (typeof window === 'undefined') return {};
  
  const screenWidth = window.innerWidth;
  const screenHeight = window.innerHeight;
  const popupWidth = 400;
  const popupHeight = 500;
  
  let x = props.position.x;
  let y = props.position.y;
  
  // 确保弹窗在屏幕内
  if (x + popupWidth > screenWidth) {
    x = screenWidth - popupWidth - 20;
  }
  if (x < 0) x = 20;
  
  if (y + popupHeight > screenHeight) {
    y = screenHeight - popupHeight - 20;
  }
  if (y < 0) y = 20;
  
  // 移动端/平板居中显示
  if (screenWidth < 1024) {
    x = (screenWidth - popupWidth) / 2;
    y = 60;
  }
  
  return {
    position: 'fixed',
    top: `${y}px`,
    left: `${x}px`,
    maxWidth: `${Math.min(popupWidth, screenWidth - 40)}px`,
    width: '100%',
    // 添加以下样式确保可拖动
    cursor: 'move',
    userSelect: 'none',
    touchAction: 'none'
  };
});
const isDraggingWindow = ref(false);
const dragStartPos = ref({ x: 0, y: 0 });

const startDrag = (e: MouseEvent | TouchEvent) => {
  isDraggingWindow.value = true;
  const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
  const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
  
  dragStartPos.value = {
    x: clientX - props.position.x,
    y: clientY - props.position.y
  };

  document.addEventListener('mousemove', handleDrag);
  document.addEventListener('touchmove', handleDrag);
  document.addEventListener('mouseup', stopDrag);
  document.addEventListener('touchend', stopDrag);
};

const handleDrag = (e: MouseEvent | TouchEvent) => {
  if (!isDraggingWindow.value) return;
  
  const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
  const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
  
  emit('update:position', {
    x: clientX - dragStartPos.value.x,
    y: clientY - dragStartPos.value.y
  });
};

const stopDrag = () => {
  isDraggingWindow.value = false;
  document.removeEventListener('mousemove', handleDrag);
  document.removeEventListener('touchmove', handleDrag);
  document.removeEventListener('mouseup', stopDrag);
  document.removeEventListener('touchend', stopDrag);
};

const emit = defineEmits(['close', 'upload-success', 'update:position']);
const toast = useToast();
const contentTheme = inject<Ref<string>>('contentTheme', ref('light'));
const isContentDark = computed(() => contentTheme.value === 'dark');

// 状态变量
const selectedHost = ref('github');
const fileInput = ref<HTMLInputElement | null>(null);
const isDragging = ref(false);
const isUploading = ref(false);
const uploadProgress = ref(0);
const previewUrl = ref('');
const uploadedUrl = ref('');
const errorMessage = ref('');

// GitHub 配置
const githubToken = ref('');
const githubRepo = ref('');
const githubBranch = ref('main');
const githubPath = ref('images/');
const enableCDN = ref(false);  // 默认不启用CDN
const cdnDomain = ref('');     // 默认没有CDN域名

// 图床配置
const smmsToken = ref('');

const freeimageToken = ref('');
const lskyApiUrl = ref('');
const lskyToken = ref('');
const customApiUrl = ref('');
const customMethod = ref('POST');
const customHeaders = ref('{}');
const customFileField = ref('file');
const customUrlPath = ref('data.url');
const customMethodOptions = ['POST', 'PUT', 'PATCH'];
const isTestingConnection = ref(false);

// 触发文件选择
const triggerFileInput = () => {
  fileInput.value?.click();
};

// 处理文件拖放
const handleFileDrop = (event: DragEvent) => {
  isDragging.value = false;
  const files = event.dataTransfer?.files;
  if (files && files.length > 0) {
    handleFile(files[0]);
  }
};

// 处理文件选择
const handleFileSelect = (event: Event) => {
  const input = event.target as HTMLInputElement;
  const files = input.files;
  if (files && files.length > 0) {
    handleFile(files[0]);
  }
};

// 添加一个变量存储当前选择的文件
const selectedFile = ref<File | null>(null);

// 处理文件
// 修改文件处理方法
const handleFile = async (file: File) => {
  // 检查文件类型
  if (!file.type.startsWith('image/')) {
    errorMessage.value = '请选择图片文件';
    return;
  }
  
  // 检查文件大小 (限制为 5MB)
  const maxSize = 5 * 1024 * 1024;
  if (file.size > maxSize) {
    errorMessage.value = '图片大小不能超过 5MB';
    return;
  }
  
  // 清除错误信息
  errorMessage.value = '';
  selectedFile.value = file;
  
  // 创建预览
  const reader = new FileReader();
  reader.onload = (e) => {
    previewUrl.value = e.target?.result as string;
  };
  reader.readAsDataURL(file);
};

// 修改插入图片方法
const insertImage = () => {
  if (!uploadedUrl.value) {
    errorMessage.value = '请先上传图片';
    return;
  }
  
  const markdownLink = `![](${uploadedUrl.value})`;
  emit('upload-success', markdownLink);
  emit('close');
  
  // 重置状态
  selectedFile.value = null;
  previewUrl.value = '';
  uploadedUrl.value = '';
  uploadProgress.value = 0;
  isUploading.value = false;
  errorMessage.value = '';
};

// 添加复制到剪贴板方法
const copyToClipboard = async (text: string) => {
  try {
    await writeClipboardText(text);
    toast.add({
      title: '成功',
      description: '已复制到剪贴板',
      color: 'success',
      duration: 2000
    });
  } catch (error) {
    toast.add({
      title: '错误',
      description: '复制失败',
      color: 'error',
      duration: 2000
    });
  }
};

// 修改startUpload方法，添加全局错误处理
const startUpload = async () => {
  if (!selectedFile.value) {
    errorMessage.value = '请先选择图片';
    return;
  }

  isUploading.value = true;
  uploadProgress.value = 0;
  errorMessage.value = '';
  
  try {
    switch(selectedHost.value) {
      case 'github':
        await uploadToGitHub(selectedFile.value);
        break;
      case 'lskypro':
        await uploadToLskyPro(selectedFile.value);
        break;
      case 'custom':
        await uploadToCustom(selectedFile.value);
        break;
      default:
        throw new Error('未知的图床类型');
    }
  } catch (error: any) {
    console.error('上传错误:', error);
    errorMessage.value = error.message || '上传失败';
    isUploading.value = false;
    
    // 添加详细错误诊断
    if (error.name === 'AbortError') {
      errorMessage.value = '请求超时，请检查网络连接';
    } else if (error.message.includes('Failed to fetch')) {
      errorMessage.value = '网络请求失败，可能是跨域问题或API不可用';
    }
  }
};
// 添加 GitHub 上传方法
const uploadToGitHub = async (file: File) => {
  if (!githubToken.value || !githubRepo.value) {
    errorMessage.value = '请先配置 GitHub Token 和仓库名';
    return;
  }

  try {
    uploadProgress.value = 30;
    
    // 生成文件名和路径
    const timestamp = Date.now();
    const fileExt = file.name.split('.').pop();
    const fileName = `${timestamp}.${fileExt}`;
    const filePath = `${githubPath.value}${fileName}`.replace(/\/\//g, '/');
    
    // 读取文件内容
    const fileContent = await readFileAsBase64(file);
    
    // 准备请求数据
    const requestData = {
      message: `Upload image ${fileName}`,
      content: fileContent,
      branch: githubBranch.value || 'main'
    };
    
    uploadProgress.value = 50;
    
    // 发送请求
    const response = await fetch(`https://api.github.com/repos/${githubRepo.value}/contents/${filePath}`, {
      method: 'PUT',
      headers: {
        'Authorization': `token ${githubToken.value}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(requestData)
    });
    
    uploadProgress.value = 80;
    
    if (!response.ok) {
      throw new Error(`GitHub 上传失败: ${response.status}`);
    }
    
    const data = await response.json();
    // 只有当启用CDN且填写了CDN域名时才使用CDN URL
    uploadedUrl.value = enableCDN.value && cdnDomain.value
      ? `https://${cdnDomain.value}/gh/${githubRepo.value}@${githubBranch.value || 'main'}/${filePath}`
      : data.content.download_url;
    
    uploadProgress.value = 100;
    isUploading.value = false;
    
    toast.add({
      title: '成功',
      description: `图片已上传到 GitHub${enableCDN.value && cdnDomain.value ? ' (CDN加速)' : ''}`,
      color: 'success',
      duration: 2000
    });
  } catch (error: any) {
    console.error('GitHub 上传错误:', error);
    errorMessage.value = error.message || 'GitHub 上传失败';
    isUploading.value = false;
  }
};

// 添加文件转 Base64 的辅助方法
const readFileAsBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve((reader.result as string).split(',')[1]);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
};

const getValueByPath = (obj: any, path: string): any => {
  if (!path) return undefined;
  return path.split('.').reduce((acc: any, key: string) => {
    if (acc === undefined || acc === null) return undefined;
    return acc[key];
  }, obj);
};

const parseLskyApiUrl = (rawApiUrl: string): URL => {
  try {
    return new URL(rawApiUrl.trim());
  } catch {
    throw new Error('兰空接口地址格式无效，请填写完整 URL');
  }
};

const buildLskyProfileUrl = (rawApiUrl: string): string => {
  const parsed = parseLskyApiUrl(rawApiUrl);
  const pathname = parsed.pathname.replace(/\/+$/, '');
  let profilePath = pathname;
  if (/\/api\/v1\/upload$/i.test(pathname)) {
    profilePath = pathname.replace(/\/upload$/i, '/profile');
  } else if (/\/upload$/i.test(pathname)) {
    profilePath = pathname.replace(/\/upload$/i, '/profile');
  } else if (/\/api\/v1$/i.test(pathname)) {
    profilePath = `${pathname}/profile`;
  } else if (/\/api$/i.test(pathname)) {
    profilePath = `${pathname}/v1/profile`;
  } else {
    profilePath = `${pathname}/profile`;
  }
  parsed.pathname = profilePath;
  parsed.search = '';
  parsed.hash = '';
  return parsed.toString();
};

const buildLskyUploadUrl = (rawApiUrl: string): string => {
  const parsed = parseLskyApiUrl(rawApiUrl);
  const pathname = parsed.pathname.replace(/\/+$/, '');
  let uploadPath = pathname;
  if (/\/api\/v1\/profile$/i.test(pathname)) {
    uploadPath = pathname.replace(/\/profile$/i, '/upload');
  } else if (/\/profile$/i.test(pathname)) {
    uploadPath = pathname.replace(/\/profile$/i, '/upload');
  } else if (/\/api\/v1$/i.test(pathname)) {
    uploadPath = `${pathname}/upload`;
  } else if (/\/api$/i.test(pathname)) {
    uploadPath = `${pathname}/v1/upload`;
  } else if (!/\/upload$/i.test(pathname)) {
    uploadPath = `${pathname}/upload`;
  }
  parsed.pathname = uploadPath;
  parsed.search = '';
  parsed.hash = '';
  return parsed.toString();
};

const validateLskyToken = async (apiUrl: string, token: string) => {
  const profileUrl = buildLskyProfileUrl(apiUrl);
  const resp = await fetch(profileUrl, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${token.trim()}`
    }
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    if (resp.status === 401 || resp.status === 403) {
      throw new Error('兰空 Token 无效或无权限');
    }
    if (resp.status === 404) {
      throw new Error('兰空接口地址无效，请确认填写的是 /api/v1/upload');
    }
    if (resp.status === 405) {
      throw new Error('兰空接口方法不允许，请检查 HTTP/HTTPS 协议与反向代理配置');
    }
    throw new Error(data?.message || `兰空连接失败: ${resp.status}`);
  }
  if (data && typeof data === 'object' && 'status' in data && data.status === false) {
    throw new Error(data?.message || '兰空 Token 验证失败');
  }
};

const uploadToLskyPro = async (file: File) => {
  if (!lskyApiUrl.value || !lskyToken.value) {
    throw new Error('请先配置兰空图床接口和Token');
  }
  const endpoint = buildLskyUploadUrl(lskyApiUrl.value.trim());
  const formData = new FormData();
  formData.append('file', file);
  uploadProgress.value = 30;
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${lskyToken.value.trim()}`
    },
    body: formData
  });
  uploadProgress.value = 70;
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data?.message || `兰空上传失败: ${response.status}`);
  }
  const url = data?.data?.url || data?.data?.links?.url || data?.url;
  if (!url || typeof url !== 'string') {
    throw new Error('兰空返回结果缺少图片地址');
  }
  uploadedUrl.value = url;
  uploadProgress.value = 100;
  isUploading.value = false;
  toast.add({
    title: '成功',
    description: '图片已上传到兰空图床',
    color: 'success',
    duration: 2000
  });
};

const uploadToCustom = async (file: File) => {
  if (!customApiUrl.value.trim()) {
    throw new Error('请先配置自定义上传接口');
  }
  let parsedHeaders: Record<string, string> = {};
  if (customHeaders.value.trim()) {
    try {
      const temp = JSON.parse(customHeaders.value);
      if (temp && typeof temp === 'object') {
        parsedHeaders = temp;
      }
    } catch {
      throw new Error('自定义请求头不是合法JSON');
    }
  }
  const headers: Record<string, string> = {};
  Object.entries(parsedHeaders).forEach(([k, v]) => {
    if (k.toLowerCase() !== 'content-type') headers[k] = String(v);
  });
  const formData = new FormData();
  formData.append((customFileField.value || 'file').trim() || 'file', file);
  uploadProgress.value = 30;
  const response = await fetch(customApiUrl.value.trim(), {
    method: (customMethod.value || 'POST').toUpperCase(),
    headers,
    body: formData
  });
  uploadProgress.value = 70;
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data?.message || `自定义图床上传失败: ${response.status}`);
  }
  const urlPath = (customUrlPath.value || 'data.url').trim();
  const url = getValueByPath(data, urlPath);
  if (!url || typeof url !== 'string') {
    throw new Error('未从自定义图床返回中解析到图片地址');
  }
  uploadedUrl.value = url;
  uploadProgress.value = 100;
  isUploading.value = false;
  toast.add({
    title: '成功',
    description: '图片已上传到自定义图床',
    color: 'success',
    duration: 2000
  });
};

const parseCustomHeaders = (): Record<string, string> => {
  let parsedHeaders: Record<string, string> = {};
  if (customHeaders.value.trim()) {
    try {
      const temp = JSON.parse(customHeaders.value);
      if (temp && typeof temp === 'object') {
        parsedHeaders = temp;
      }
    } catch {
      throw new Error('自定义请求头不是合法JSON');
    }
  }
  const headers: Record<string, string> = {};
  Object.entries(parsedHeaders).forEach(([k, v]) => {
    if (k.toLowerCase() !== 'content-type') headers[k] = String(v);
  });
  return headers;
};

const testConnection = async () => {
  if (isTestingConnection.value) return;
  isTestingConnection.value = true;
  errorMessage.value = '';
  try {
    if (selectedHost.value === 'github') {
      if (!githubToken.value.trim() || !githubRepo.value.trim()) {
        throw new Error('请先填写 GitHub Token 和仓库名');
      }
      const userResp = await fetch('https://api.github.com/user', {
        headers: {
          Authorization: `token ${githubToken.value.trim()}`,
          Accept: 'application/vnd.github+json'
        }
      });
      if (!userResp.ok) {
        throw new Error(`GitHub Token 验证失败: ${userResp.status}`);
      }
      const repoResp = await fetch(`https://api.github.com/repos/${githubRepo.value.trim()}`, {
        headers: {
          Authorization: `token ${githubToken.value.trim()}`,
          Accept: 'application/vnd.github+json'
        }
      });
      if (!repoResp.ok) {
        throw new Error(`GitHub 仓库访问失败: ${repoResp.status}`);
      }
      toast.add({ title: '成功', description: 'GitHub 连接正常', color: 'success', duration: 2200 });
      return;
    }

    if (selectedHost.value === 'lskypro') {
      if (!lskyApiUrl.value.trim() || !lskyToken.value.trim()) {
        throw new Error('请先填写兰空接口和Token');
      }
      await validateLskyToken(lskyApiUrl.value.trim(), lskyToken.value.trim());
      toast.add({ title: '成功', description: '兰空 Token 验证通过，图床接口可用', color: 'success', duration: 2200 });
      return;
    }

    if (selectedHost.value === 'custom') {
      if (!customApiUrl.value.trim()) {
        throw new Error('请先填写自定义上传接口 URL');
      }
      const headers = parseCustomHeaders();
      const fd = new FormData();
      const resp = await fetch(customApiUrl.value.trim(), {
        method: (customMethod.value || 'POST').toUpperCase(),
        headers,
        body: fd
      });
      if (resp.status >= 500) {
        throw new Error(`自定义图床服务异常: ${resp.status}`);
      }
      toast.add({ title: '成功', description: '自定义图床接口可访问', color: 'success', duration: 2200 });
      return;
    }

    throw new Error('当前图床类型暂不支持测试');
  } catch (error: any) {
    errorMessage.value = error.message || '连接测试失败';
    toast.add({ title: '失败', description: errorMessage.value, color: 'error', duration: 2600 });
  } finally {
    isTestingConnection.value = false;
  }
};



const uploadToFreeImage = async (file: File) => {
  const formData = new FormData();
  formData.append('source', file);
  formData.append('key', '6d207e02198a847aa98d0a2a901485a5');
  formData.append('action', 'upload');
  formData.append('format', 'json');

  try {
    uploadProgress.value = 30;
    
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000); // 延长超时时间
    
    const response = await fetch('https://freeimage.host/api/1/upload', {
      method: 'POST',
      body: formData,
      signal: controller.signal,
      headers: {
        'Accept': 'application/json'
      }
    });
    clearTimeout(timeoutId);
    
    uploadProgress.value = 70;
    
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.message || `FreeImage上传失败: ${response.status}`);
    }
    
    const data = await response.json();
    if (data.status_code === 200) {
      uploadedUrl.value = data.image.url;
      uploadProgress.value = 100;
      isUploading.value = false;
      
      toast.add({
        title: '成功',
        description: '图片已上传到FreeImage',
        color: 'success',
        duration: 2000
      });
    } else {
      throw new Error(data.message || 'FreeImage上传失败');
    }
  } catch (error: any) {
    console.error('FreeImage上传错误:', error);
    errorMessage.value = error.name === 'AbortError'
      ? '请求超时，请检查网络连接'
      : error.message || 'FreeImage上传失败，请稍后再试';
    isUploading.value = false;
  }
};
// 保存配置到 localStorage
const saveConfig = () => {
  try {
    const config = {
      selectedHost: selectedHost.value,
      github: {
        token: githubToken.value,
        repo: githubRepo.value,
        branch: githubBranch.value,
        path: githubPath.value,
        enableCDN: enableCDN.value,
        cdnDomain: cdnDomain.value
      },
      smms: {
        token: smmsToken.value
      },
      freeimage: {
        token: freeimageToken.value
      },
      lskypro: {
        apiUrl: lskyApiUrl.value,
        token: lskyToken.value
      },
      custom: {
        apiUrl: customApiUrl.value,
        method: customMethod.value,
        headers: customHeaders.value,
        fileField: customFileField.value,
        urlPath: customUrlPath.value
      }
    };
    
    localStorage.setItem('imageHostingConfig', JSON.stringify(config));
    
    toast.add({
      title: '成功',
      description: '配置已保存',
      color: 'success',
      duration: 2000
    });
  } catch (error) {
    console.error('保存配置失败:', error);
    toast.add({
      title: '错误',
      description: '保存配置失败',
      color: 'error',
      duration: 2000
    });
  }
};

// 从 localStorage 加载配置
const loadConfig = () => {
  const configStr = localStorage.getItem('imageHostingConfig');
  if (configStr) {
    try {
      const config = JSON.parse(configStr);
      selectedHost.value = config.selectedHost || 'github';
      
      if (config.github) {
        githubToken.value = config.github.token || '';
        githubRepo.value = config.github.repo || '';
        githubBranch.value = config.github.branch || 'main';
        githubPath.value = config.github.path || 'images/';
        enableCDN.value = config.github.enableCDN || false;
        cdnDomain.value = config.github.cdnDomain || ''; // 加载时不设置默认值
      }
      
      if (config.smms) {
        smmsToken.value = config.smms.token || '';
      }
      if (config.freeimage) {
        freeimageToken.value = config.freeimage.token || '';
      }
      if (config.lskypro) {
        lskyApiUrl.value = config.lskypro.apiUrl || '';
        lskyToken.value = config.lskypro.token || '';
      }
      if (config.custom) {
        customApiUrl.value = config.custom.apiUrl || '';
        customMethod.value = config.custom.method || 'POST';
        customHeaders.value = config.custom.headers || '{}';
        customFileField.value = config.custom.fileField || 'file';
        customUrlPath.value = config.custom.urlPath || 'data.url';
      }
    } catch (error) {
      console.error('加载配置失败:', error);
    }
  }
};

// 监听配置变化并自动保存
watch([selectedHost, githubToken, githubRepo, githubBranch, githubPath, enableCDN, cdnDomain, smmsToken, freeimageToken, lskyApiUrl, lskyToken, customApiUrl, customMethod, customHeaders, customFileField, customUrlPath], 
  () => {
    saveConfig();
  },
  { deep: true }
);

// 组件挂载时加载配置
onMounted(() => {
  loadConfig();
});
</script>

<style scoped>
.image-hosting-popup {
  position: fixed !important;
  border: 1px solid var(--nw-floating-border);
  background: var(--nw-floating-bg);
  color: var(--nw-floating-text);
  box-shadow: var(--nw-floating-shadow);
}

.image-hosting-popup.is-dark {
  --nw-floating-bg: #0f172a;
  --nw-floating-text: #f8fafc;
  --nw-floating-border: rgba(255, 255, 255, 0.18);
  --nw-floating-shadow: 0 18px 46px rgba(0, 0, 0, 0.42);
  --nw-floating-hover-bg: rgba(249, 115, 22, 0.22);
  --nw-floating-hover-border: rgba(251, 146, 60, 0.44);
}

.image-hosting-popup:not(.is-dark) {
  --nw-floating-bg: #ffffff;
  --nw-floating-text: #111827;
  --nw-floating-border: rgba(15, 23, 42, 0.14);
  --nw-floating-shadow: 0 18px 46px rgba(15, 23, 42, 0.16);
}

.image-hosting-popup.is-dark .nw-action-btn:not(.nw-action-btn--primary):not(.nw-action-btn--danger) {
  --nw-action-bg: rgba(255, 255, 255, .06);
  --nw-action-text: #cbd5e1;
  --nw-action-border: rgba(255, 255, 255, .12);
  --nw-action-hover-bg: rgba(249, 115, 22, 0.22);
  --nw-action-hover-border: rgba(251, 146, 60, 0.44);
  --nw-action-hover-text: #fff;
}

.image-hosting-popup :deep(input),
.image-hosting-popup :deep(textarea),
.image-hosting-popup :deep([role="combobox"]) {
  color: var(--nw-floating-text) !important;
}

.image-hosting-popup :deep(input::placeholder),
.image-hosting-popup :deep(textarea::placeholder) {
  color: color-mix(in srgb, var(--nw-floating-text) 54%, transparent) !important;
}

.image-drop-zone {
  border-color: color-mix(in srgb, var(--nw-floating-text) 28%, transparent);
  background: color-mix(in srgb, var(--nw-floating-bg) 74%, transparent);
}

.image-drop-zone:hover,
.image-drop-zone.border-blue-400 {
  border-color: rgba(59, 130, 246, 0.82) !important;
  background: rgba(59, 130, 246, 0.10);
}

.image-drop-icon,
.image-helper-text {
  color: color-mix(in srgb, var(--nw-floating-text) 68%, transparent);
}

.image-url-row {
  border: 1px solid color-mix(in srgb, var(--nw-floating-text) 18%, transparent);
  background: color-mix(in srgb, var(--nw-floating-text) 8%, transparent);
}

.image-url-input {
  color: var(--nw-floating-text);
}

.image-host-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.image-host-btn {
  height: 32px;
  min-width: 68px;
  padding: 0 12px;
  font-size: 13px;
  font-weight: 650;
}

@media (max-width: 768px) {
  .image-hosting-popup {
    max-height: 90vh;
    overflow-y: auto;
  }
}
</style>
