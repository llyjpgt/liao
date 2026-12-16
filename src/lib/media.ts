import { supabase } from './supabase';

export const MAX_FILE_SIZE_BYTES = 20 * 1024 * 1024; // 20 MB
export const MAX_AVATAR_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const signedUrlCache = new Map<string, { url: string; expiresAt: number }>();

export function formatFileSize(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Compress an image file on the client before uploading to save bandwidth & storage.
 */
export async function compressImage(file: File, maxDimension = 1600, quality = 0.82): Promise<File> {
  if (!file.type.startsWith('image/') || file.type === 'image/gif') {
    return file;
  }

  return new Promise((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      let { width, height } = img;

      if (width <= maxDimension && height <= maxDimension && file.size < 400 * 1024) {
        resolve(file);
        return;
      }

      if (width > maxDimension || height > maxDimension) {
        if (width >= height) {
          height = Math.round((height * maxDimension) / width);
          width = maxDimension;
        } else {
          width = Math.round((width * maxDimension) / height);
          height = maxDimension;
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(file);
        return;
      }

      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          if (!blob || blob.size >= file.size) {
            resolve(file);
            return;
          }
          const baseName = file.name.replace(/\.[^.]+$/, '');
          resolve(new File([blob], `${baseName}.webp`, { type: 'image/webp' }));
        },
        'image/webp',
        quality
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };

    img.src = objectUrl;
  });
}

function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._\-\u4e00-\u9fa5]/g, '_').slice(0, 80);
}

export async function uploadChatFile(conversationId: string, rawFile: File) {
  const isImage = rawFile.type.startsWith('image/');
  const file = isImage ? await compressImage(rawFile) : rawFile;

  if (file.size > MAX_FILE_SIZE_BYTES) {
    throw new Error(`文件不能超过 ${formatFileSize(MAX_FILE_SIZE_BYTES)}`);
  }

  const safeName = sanitizeFileName(file.name || (isImage ? 'image.webp' : 'file'));
  const objectPath = `${conversationId}/${crypto.randomUUID()}_${safeName}`;

  const { error } = await supabase.storage.from('chat-media').upload(objectPath, file, {
    contentType: file.type || 'application/octet-stream',
    upsert: false,
  });

  if (error) {
    throw new Error(`上传失败: ${error.message}`);
  }

  return {
    filePath: objectPath,
    fileName: rawFile.name || safeName,
    fileSize: file.size,
    fileMime: file.type || 'application/octet-stream',
    isImage,
  };
}

export async function getSignedMediaUrl(filePath: string): Promise<string> {
  const cached = signedUrlCache.get(filePath);
  if (cached && cached.expiresAt > Date.now() + 60_000) {
    return cached.url;
  }

  const { data, error } = await supabase.storage
    .from('chat-media')
    .createSignedUrl(filePath, 3600);

  if (error || !data?.signedUrl) {
    throw new Error(error?.message || '无法获取文件链接');
  }

  signedUrlCache.set(filePath, {
    url: data.signedUrl,
    expiresAt: Date.now() + 3500_000,
  });

  return data.signedUrl;
}

export async function uploadAvatar(userId: string, rawFile: File): Promise<string> {
  const file = await compressImage(rawFile, 512, 0.85);
  if (file.size > MAX_AVATAR_SIZE_BYTES) {
    throw new Error('头像图片不能超过 5 MB');
  }

  const ext = file.type === 'image/webp' ? 'webp' : 'jpg';
  const path = `${userId}/avatar_${Date.now()}.${ext}`;

  const { error } = await supabase.storage.from('avatars').upload(path, file, {
    contentType: file.type || 'image/webp',
    upsert: true,
  });

  if (error) {
    throw new Error(`头像上传失败: ${error.message}`);
  }

  const { data } = supabase.storage.from('avatars').getPublicUrl(path);
  return data.publicUrl;
}
