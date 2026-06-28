// src/lib/sync.js
import { getLinks } from './storage';
import { mergeData } from './utils';

const FILE_NAME = 'kosh_backup.json';

const getAuthToken = () => {
  return new Promise((resolve, reject) => {
    chrome.identity.getAuthToken({ interactive: true }, (token) => {
      if (chrome.runtime.lastError) {
        reject(chrome.runtime.lastError.message);
      } else {
        resolve(token);
      }
    });
  });
};

const findBackupFile = async (token) => {
  console.log('[Kosh Sync] Searching for backup file in appDataFolder...');
  const url = `https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=name='${FILE_NAME}'&fields=files(id, name)`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` }
  });
  if (!res.ok) throw new Error('Failed to search Drive: ' + res.statusText);
  const data = await res.json();
  const fileId = data.files && data.files.length > 0 ? data.files[0].id : null;
  console.log(`[Kosh Sync] Found file ID: ${fileId || 'None (New User)'}`);
  return fileId;
};

export const pushToDrive = async () => {
  console.log('[Kosh Sync] Starting Push to Drive...');
  const token = await getAuthToken();
  console.log('[Kosh Sync] Auth token acquired.');
  
  const links = await getLinks();
  console.log(`[Kosh Sync] Found ${links.length} local links to backup.`);
  
  const fileContent = JSON.stringify(links, null, 2);
  const fileId = await findBackupFile(token);

  if (fileId) {
    console.log('[Kosh Sync] Updating existing file on Drive...');
    // Update existing file
    const res = await fetch(`https://www.googleapis.com/upload/drive/v3/files/${fileId}?uploadType=media`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: fileContent
    });
    if (!res.ok) throw new Error('Failed to update file on Drive');
    return await res.json();
  } else {
    // Create new file
    const metadata = {
      name: FILE_NAME,
      parents: ['appDataFolder']
    };
    
    const boundary = '-------314159265358979323846';
    const delimiter = `\r\n--${boundary}\r\n`;
    const closeDelimiter = `\r\n--${boundary}--`;
    
    const multipartRequestBody =
      delimiter +
      'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
      JSON.stringify(metadata) +
      delimiter +
      'Content-Type: application/json\r\n\r\n' +
      fileContent +
      closeDelimiter;

    const res = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': `multipart/related; boundary=${boundary}`
      },
      body: multipartRequestBody
    });
    
    if (!res.ok) {
        const errText = await res.text();
        console.error('[Kosh Sync] Create error:', errText);
        throw new Error('Failed to create file on Drive');
    }
    console.log('[Kosh Sync] Successfully created new backup file.');
    return await res.json();
  }
};

export const pullFromDrive = async () => {
  console.log('[Kosh Sync] Starting Pull from Drive...');
  const token = await getAuthToken();
  console.log('[Kosh Sync] Auth token acquired.');
  
  const fileId = await findBackupFile(token);
  
  if (!fileId) {
    console.warn('[Kosh Sync] No backup found on Google Drive. Nothing to pull.');
    throw new Error('No backup found on Google Drive.');
  }

  console.log(`[Kosh Sync] Downloading file content for ID: ${fileId}...`);
  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
    headers: { Authorization: `Bearer ${token}` }
  });
  
  if (!res.ok) throw new Error('Failed to download from Drive');
  
  const driveData = await res.json();
  console.log(`[Kosh Sync] Downloaded ${driveData.length} links from Drive.`);
  
  if (!Array.isArray(driveData)) {
    throw new Error('Invalid backup format');
  }

  const currentData = await getLinks();
  const merged = mergeData(currentData, driveData);
  console.log(`[Kosh Sync] Merged data: ${merged.length} total links.`);
  
  await chrome.storage.local.set({ links: merged });
  console.log('[Kosh Sync] Successfully saved pulled data to local storage.');
  return merged;
};
