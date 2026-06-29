const FILE_NAME = 'kosh_backup.json';

export const findBackupFile = async (token: string) => {
  const url = `https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=name='${FILE_NAME}'&fields=files(id, name)`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` }
  });
  if (!res.ok) throw new Error('Failed to search Drive: ' + res.statusText);
  const data = await res.json();
  return data.files && data.files.length > 0 ? data.files[0].id : null;
};

export const pullFromDrive = async (token: string) => {
  const fileId = await findBackupFile(token);
  
  if (!fileId) {
    return []; // Return empty array if no backup exists
  }

  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
    headers: { Authorization: `Bearer ${token}` }
  });
  
  if (!res.ok) throw new Error('Failed to download from Drive');
  
  const driveData = await res.json();
  if (!Array.isArray(driveData)) {
    throw new Error('Invalid backup format');
  }

  return driveData;
};
