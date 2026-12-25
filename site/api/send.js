// Серверная функция: пересылает заявку в Web3Forms.
// Ключ доступа хранится в переменной окружения WEB3FORMS_KEY
// и не попадает в код страницы.
export default async function handler(request, response) {
  if (request.method !== 'POST') {
    return response.status(405).json({ success: false, message: 'Метод не поддерживается' });
  }
  try {
    let body = '';
    for await (const chunk of request) body += chunk;
    const data = JSON.parse(body || '{}');
    data.access_key = process.env.WEB3FORMS_KEY;
    const upstream = await fetch('https://api.web3forms.com/submit', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'User-Agent': 'Mozilla/5.0 (compatible; KrugLanding/1.0)',
      },
      body: JSON.stringify(data),
    });
    const text = await upstream.text();
    let result;
    try {
      result = JSON.parse(text);
    } catch (e) {
      // ответ не JSON (например, страница защиты хостинга) — показываем для диагностики
      result = { success: false, message: 'Web3Forms вернул не-JSON ответ', httpStatus: upstream.status, raw: text.slice(0, 300) };
    }
    return response.status(200).json(result);
  } catch (error) {
    return response.status(500).json({ success: false, message: 'Не удалось отправить заявку', detail: String(error && error.message || error).slice(0, 300) });
  }
}
