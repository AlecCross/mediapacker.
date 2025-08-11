'use client';

import { useState, useRef } from 'react';

// Асинхронна функція для отримання тривалості аудіофайлу
const getAudioDuration = (file: File): Promise<number> => {
  return new Promise((resolve, reject) => {
    const audio = new Audio();
    audio.preload = 'metadata'; // Завантажуємо лише метадані
    audio.onloadedmetadata = () => {
      resolve(audio.duration);
    };
    audio.onerror = () => {
      reject(new Error('Помилка завантаження аудіофайлу.'));
    };
    audio.src = URL.createObjectURL(file);
  });
};

export default function Home() {
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  const handleConvert = async () => {
    if (!audioFile || !imageFile) {
      setMessage('Будь ласка, оберіть аудіо та зображення.');
      return;
    }

    setLoading(true);
    setMessage('Конвертація...');

    try {
      // Отримуємо тривалість аудіо
      const audioDuration = await getAudioDuration(audioFile);

      // Завантаження файлів
      const imageBitmap = await createImageBitmap(imageFile);

      // Створюємо аудіо-елемент, щоб отримати аудіопотік
      const audioEl = Object.assign(document.createElement('audio'), {
        src: URL.createObjectURL(audioFile),
      });
      // Очікуємо завантаження метаданих аудіо, щоб переконатися, що воно готове до використання
      await new Promise<void>((resolve) => {
        audioEl.onloadedmetadata = () => resolve();
      });

      const audioContext = new AudioContext();
      const audioSource = audioContext.createMediaElementSource(audioEl);
      const audioDestination = audioContext.createMediaStreamDestination();
      audioSource.connect(audioDestination);
      const audioStream = audioDestination.stream;

      // Додаємо відео-трек (один кадр)
      const canvas = document.createElement('canvas');
      // Розмір канвасу встановлюємо за розміром зображення
      canvas.width = imageBitmap.width;
      canvas.height = imageBitmap.height;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(imageBitmap, 0, 0); // Малюємо зображення на канвасі
      }
      // Захоплюємо потік з canvas з 1 FPS (один кадр в секунду)
      // Це створює статичне відео з одного зображення
      const videoStream = canvas.captureStream(1);

      // Об'єднуємо аудіо- та відеопотоки в один MediaStream
      const combinedStream = new MediaStream();
      // Додаємо відео-трек
      combinedStream.addTrack(videoStream.getVideoTracks()[0]);
      // Додаємо аудіо-трек
      combinedStream.addTrack(audioStream.getAudioTracks()[0]);

      // Запис у MP4 за допомогою MediaRecorder
      const mimeType = 'video/mp4; codecs="avc1.42002a, mp4a.40.2"'; // Тип MP4 з H.264 та AAC кодеками
      if (!MediaRecorder.isTypeSupported(mimeType)) {
        setMessage('Ваш браузер не підтримує запис у формат MP4.');
        setLoading(false);
        return;
      }

      const recorder = new MediaRecorder(combinedStream, { mimeType });
      const chunks: BlobPart[] = []; // Масив для зберігання шматків записаних даних

      // Обробник події, коли доступні нові дані запису
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunks.push(event.data);
        }
      };

      // Обробник події, коли запис зупинився
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: mimeType }); // Створюємо Blob з усіх шматків
        const url = URL.createObjectURL(blob); // Створюємо тимчасовий URL для Blob
        const a = document.createElement('a'); // Створюємо посилання для завантаження
        a.href = url;
        a.download = 'converted-audio.mp4'; // Ім'я файлу для завантаження
        a.click(); // Імітуємо клік для початку завантаження
        URL.revokeObjectURL(url); // Очищуємо тимчасовий URL

        setMessage('Готово! Файл збережено. ✅');
        setLoading(false);
      };

      audioEl.play(); // Запускаємо відтворення аудіо, щоб MediaRecorder міг його захопити
      recorder.start(); // Запускаємо запис

      // Зупиняємо запис після завершення тривалості аудіо
      setTimeout(() => {
        recorder.stop(); // Зупиняємо запис
        audioEl.pause(); // Зупиняємо відтворення аудіо
        URL.revokeObjectURL(audioEl.src); // Очищуємо URL аудіо-елемента
      }, audioDuration * 1000); // audioDuration в секундах, перетворюємо в мілісекунди

    } catch (error) {
      setMessage(`Помилка: ${(error as Error).message} ❌`);
      setLoading(false);
    }
  };

  return (
    <div style={{ padding: '2rem', textAlign: 'center', backgroundColor: '#f0f4f8', minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
      <h1 style={{ color: '#2c3e50', marginBottom: '1.5rem' }}>Конвертер Аудіо в MP4 �➡️🎬</h1>
      {message && <p style={{ color: message.includes('Помилка') ? '#e74c3c' : '#27ae60', fontWeight: 'bold' }}>{message}</p>}
      <div style={{ marginBottom: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem', width: '80%', maxWidth: '400px', backgroundColor: '#ffffff', padding: '1.5rem', borderRadius: '10px', boxShadow: '0 4px 15px rgba(0, 0, 0, 0.1)' }}>
        <label style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', color: '#34495e', fontWeight: '500' }}>
          Оберіть аудіофайл (.mp3, .wav):
          <input
            type="file"
            accept="audio/*"
            onChange={(e) => setAudioFile(e.target.files?.[0] || null)}
            disabled={loading}
            style={{ marginTop: '0.5rem', padding: '0.5rem', border: '1px solid #bdc3c7', borderRadius: '5px', width: '100%' }}
          />
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', color: '#34495e', fontWeight: '500' }}>
          Оберіть зображення (.jpg, .png):
          <input
            type="file"
            accept="image/*"
            onChange={(e) => setImageFile(e.target.files?.[0] || null)}
            disabled={loading}
            style={{ marginTop: '0.5rem', padding: '0.5rem', border: '1px solid #bdc3c7', borderRadius: '5px', width: '100%' }}
          />
        </label>
      </div>
      <button
        onClick={handleConvert}
        disabled={loading || !audioFile || !imageFile}
        style={{
          backgroundColor: loading ? '#95a5a6' : '#3498db',
          color: 'white',
          padding: '0.75rem 1.5rem',
          borderRadius: '8px',
          border: 'none',
          cursor: loading ? 'not-allowed' : 'pointer',
          fontSize: '1rem',
          fontWeight: 'bold',
          transition: 'background-color 0.3s ease, transform 0.2s ease',
          boxShadow: '0 4px 8px rgba(0, 0, 0, 0.1)',
        }}
      >
        {loading ? 'Конвертація...' : 'Конвертувати'}
      </button>
    </div>
  );
}
