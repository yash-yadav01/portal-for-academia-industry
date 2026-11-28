import { ref, uploadBytesResumable, getDownloadURL, deleteObject } from 'firebase/storage';
import { auth, storage, isFirebaseConfigured, isStorageConfigured } from './firebase';

export const MAX_PORTFOLIO_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
export const UPLOAD_STALL_TIMEOUT_MS = 20000; // 20s inactivity watchdog

export const ALLOWED_PORTFOLIO_MIME_TYPES = [
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
];

const EXTENSION_TO_MIME = {
  '.pdf': 'application/pdf',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
};

const ALLOWED_EXTENSIONS = Object.keys(EXTENSION_TO_MIME);

export function sanitizeFileName(fileName = 'document') {
  return String(fileName)
    .trim()
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/_{2,}/g, '_')
    .slice(0, 120) || 'document';
}

export function formatFileSize(bytes = 0) {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function resolvePortfolioMimeType(file) {
  if (!file) return '';
  const fileName = String(file.name || '').toLowerCase();
  const matchedExt = ALLOWED_EXTENSIONS.find((ext) => fileName.endsWith(ext));
  if (!matchedExt) return '';

  const expectedMime = EXTENSION_TO_MIME[matchedExt];
  const rawMime = String(file.type || '').toLowerCase().trim();

  if (!rawMime) {
    return expectedMime;
  }

  // Some browsers report image/jpg for .jpg files
  const normalizedMime = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
  if (!ALLOWED_PORTFOLIO_MIME_TYPES.includes(normalizedMime)) {
    return '';
  }

  // Prevent disguised extensions (e.g. an image renamed to .pdf or vice versa)
  if (matchedExt === '.pdf' && normalizedMime !== 'application/pdf') return '';
  if (matchedExt !== '.pdf' && normalizedMime === 'application/pdf') return '';

  return normalizedMime;
}

export function validatePortfolioFile(file) {
  if (!file) {
    throw new Error('Please choose a file to upload.');
  }

  const resolvedMime = resolvePortfolioMimeType(file);
  if (!resolvedMime) {
    throw new Error('Unsupported file format. Only PDF, PNG, JPG, and WEBP files up to 5 MB are permitted.');
  }

  if (typeof file.size !== 'number' || file.size <= 0) {
    throw new Error('Selected file is empty.');
  }

  if (file.size > MAX_PORTFOLIO_FILE_BYTES) {
    throw new Error(`File exceeds the 5 MB limit (${formatFileSize(file.size)} selected).`);
  }

  return resolvedMime;
}

export function validatePortfolioImageFile(file) {
  const resolvedMime = validatePortfolioFile(file);
  if (!resolvedMime.startsWith('image/')) {
    throw new Error('Project image must be a PNG, JPG, or WEBP image (max 5 MB).');
  }
  return resolvedMime;
}

export function getReadableStorageError(error) {
  const code = error?.code || '';
  switch (code) {
    case 'storage/unauthenticated':
      return 'Your authentication session is missing or expired. Please sign in again and retry the upload.';
    case 'storage/unauthorized':
      return 'Upload permission was denied by Firebase Storage security rules. Ensure you are signed in as a student and storage.rules are deployed.';
    case 'storage/bucket-not-found':
    case 'storage/project-not-found':
      return 'Firebase Storage bucket is not configured or provisioned. Verify VITE_FIREBASE_STORAGE_BUCKET and enable Storage in Firebase Console.';
    case 'storage/retry-limit-exceeded':
    case 'storage/upload-timeout':
      return 'Upload timed out without progress. Check your internet connection, Firebase Storage CORS rules, and deployed storage.rules, then retry.';
    case 'storage/canceled':
      return 'Upload canceled.';
    case 'storage/quota-exceeded':
      return 'Firebase Storage quota has been exceeded for this project.';
    case 'storage/invalid-checksum':
      return 'File integrity check failed during transfer. Please retry the upload.';
    default:
      return error?.message || 'Document upload failed. Please check your connection and try again.';
  }
}

function readFileAsDataUrl(file, { onProgress, onRegisterAbort } = {}) {
  return new Promise((resolve, reject) => {
    if (typeof FileReader === 'undefined') {
      if (onProgress) onProgress(100);
      resolve('');
      return;
    }
    if (file.size > 1.5 * 1024 * 1024) {
      // Avoid overflowing localStorage quota with multi-MB base64 strings
      if (onProgress) onProgress(100);
      resolve('');
      return;
    }
    const reader = new FileReader();
    if (onRegisterAbort) {
      onRegisterAbort(() => {
        try {
          reader.abort();
        } catch {
          // Ignore
        }
      });
    }
    reader.onprogress = (evt) => {
      if (onProgress && evt.lengthComputable && evt.total > 0) {
        onProgress(Math.min(99, Math.round((evt.loaded / evt.total) * 100)));
      }
    };
    reader.onload = () => {
      if (onProgress) onProgress(100);
      resolve(typeof reader.result === 'string' ? reader.result : '');
    };
    reader.onabort = () => reject(createStorageError('storage/canceled', getReadableStorageError({ code: 'storage/canceled' })));
    reader.onerror = () => resolve('');
    reader.readAsDataURL(file);
  });
}

function createStorageError(code, message) {
  const err = new Error(message);
  err.code = code;
  return err;
}

/**
 * Uploads a validated portfolio document to Firebase Storage under
 * `portfolios/{userId}/{docId}_{sanitizedName}`.
 * Falls back cleanly to local preview metadata when `.env` Firebase credentials are absent.
 */
export async function uploadPortfolioFile({ userId, docId, file, imageOnly = false, onProgress, onCancelReady }) {
  if (!userId) {
    throw createStorageError('storage/unauthenticated', getReadableStorageError({ code: 'storage/unauthenticated' }));
  }

  const resolvedMimeType = imageOnly ? validatePortfolioImageFile(file) : validatePortfolioFile(file);
  const safeName = sanitizeFileName(file.name);
  const storagePath = `portfolios/${userId}/${docId}_${safeName}`;

  if (onProgress) onProgress(0);

  if (isFirebaseConfigured) {
    if (!isStorageConfigured || !storage) {
      throw createStorageError('storage/bucket-not-found', getReadableStorageError({ code: 'storage/bucket-not-found' }));
    }

    if (!auth?.currentUser || auth.currentUser.uid !== userId) {
      throw createStorageError('storage/unauthenticated', getReadableStorageError({ code: 'storage/unauthenticated' }));
    }

    const storageRef = ref(storage, storagePath);
    const uploadTask = uploadBytesResumable(storageRef, file, {
      contentType: resolvedMimeType,
      customMetadata: {
        studentId: userId,
        docId,
      },
    });

    const downloadURL = await new Promise((resolve, reject) => {
      let settled = false;
      let stallTimer = null;
      let highestBytes = -1;
      let highestPct = 0;

      const clearStallTimer = () => {
        if (stallTimer) {
          clearTimeout(stallTimer);
          stallTimer = null;
        }
      };

      const finishReject = (err) => {
        if (settled) return;
        settled = true;
        clearStallTimer();
        const readable = getReadableStorageError(err);
        const wrapped = err instanceof Error ? err : new Error(readable);
        if (err?.code) wrapped.code = err.code;
        wrapped.message = readable;
        reject(wrapped);
      };

      const armStallTimer = () => {
        clearStallTimer();
        stallTimer = setTimeout(() => {
          if (settled) return;
          try {
            uploadTask.cancel();
          } catch {
            // Ignore cancel errors on already-terminated tasks
          }
          finishReject(
            createStorageError(
              'storage/upload-timeout',
              getReadableStorageError({ code: 'storage/upload-timeout' })
            )
          );
        }, UPLOAD_STALL_TIMEOUT_MS);
      };

      if (onCancelReady) {
        onCancelReady(() => {
          if (settled) return;
          try {
            uploadTask.cancel();
          } catch {
            // Ignore
          }
          finishReject(createStorageError('storage/canceled', getReadableStorageError({ code: 'storage/canceled' })));
        });
      }

      armStallTimer();

      uploadTask.on(
        'state_changed',
        (snapshot) => {
          if (settled) return;
          if (snapshot.bytesTransferred > highestBytes) {
            highestBytes = snapshot.bytesTransferred;
            armStallTimer();
          }
          if (onProgress && snapshot.totalBytes > 0) {
            const pct = Math.min(99, Math.max(highestPct, Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100)));
            highestPct = pct;
            onProgress(pct);
          }
        },
        (error) => {
          finishReject(error);
        },
        async () => {
          if (settled) return;
          clearStallTimer();
          try {
            const url = await getDownloadURL(uploadTask.snapshot.ref);
            if (settled) return;
            settled = true;
            if (onProgress) onProgress(100);
            resolve(url);
          } catch (err) {
            finishReject(err);
          }
        }
      );
    });

    return {
      storagePath,
      downloadURL,
      fileName: file.name,
      mimeType: resolvedMimeType,
      sizeBytes: file.size,
      isLocalFallback: false,
    };
  }

  // Local preview read when Firebase Storage credentials are omitted from .env
  let cancelled = false;
  let abortReader = null;
  if (onCancelReady) {
    onCancelReady(() => {
      cancelled = true;
      if (abortReader) abortReader();
    });
  }

  const previewUrl = await readFileAsDataUrl(file, {
    onProgress,
    onRegisterAbort: (fn) => {
      abortReader = fn;
    },
  });
  if (cancelled) {
    throw createStorageError('storage/canceled', getReadableStorageError({ code: 'storage/canceled' }));
  }

  return {
    storagePath: `local/${storagePath}`,
    downloadURL: previewUrl,
    fileName: file.name,
    mimeType: resolvedMimeType,
    sizeBytes: file.size,
    isLocalFallback: true,
  };
}

export async function deletePortfolioFile(storagePath) {
  if (!storagePath || storagePath.startsWith('local/')) return true;
  if (isFirebaseConfigured && isStorageConfigured && storage) {
    try {
      await deleteObject(ref(storage, storagePath));
    } catch (err) {
      if (err?.code !== 'storage/object-not-found') {
        throw new Error(getReadableStorageError(err));
      }
    }
  }
  return true;
}
