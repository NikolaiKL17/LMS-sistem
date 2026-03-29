# LMS Sistem

Node.js LMS-приложение с Express, JWT-авторизацией, загрузкой файлов и хранением данных в JSON или MongoDB Atlas.

## Локальный запуск

1. Установите зависимости:

```bash
npm install
```

2. Создайте файл .env на основе .env.example.

3. Для локального запуска без MongoDB используйте:

```env
STORAGE_MODE=json
MONGO_URI=
MONGO_DB_NAME=lms_mvp
PORT=3000
JWT_SECRET=change_me_to_a_long_random_secret
MAX_FILE_SIZE_MB=10
```

4. Запустите сервер:

```bash
npm start
```

Сайт будет доступен по адресу http://localhost:3000.

## Подключение MongoDB Atlas

В проекте MongoDB уже поддерживается в [server.js](server.js). Отдельный код подключения из Atlas вставлять не нужно, достаточно правильно заполнить переменные окружения.

Что сделать в Atlas:

1. Создать cluster.
2. Создать Database User.
3. В Network Access добавить 0.0.0.0/0 для хостинга или IP вашего сервера.
4. В Connect выбрать Drivers и взять строку подключения.
5. Подставить логин, пароль и имя базы, например lms_mvp.

Пример рабочего MONGO_URI:

```env
STORAGE_MODE=mongo
MONGO_URI=mongodb+srv://diplomka14882_db_user:YOUR_PASSWORD@cluster0121.vrkskal.mongodb.net/lms_mvp?retryWrites=true&w=majority&appName=Cluster0121
MONGO_DB_NAME=lms_mvp
PORT=3000
JWT_SECRET=change_me_to_a_long_random_secret
MAX_FILE_SIZE_MB=10
```

Если в пароле есть символы вроде @, :, /, ?, #, их нужно URL-encode.

## Деплой в интернет

Самый простой вариант для этого проекта: Render или Railway. GitHub Pages не подходит, потому что здесь есть серверный файл [server.js](server.js).

### Render

1. Зайдите в Render.
2. Создайте New Web Service.
3. Подключите GitHub-репозиторий.
4. Укажите:
   Build Command: npm install
   Start Command: npm start
5. Добавьте переменные окружения:
   STORAGE_MODE=mongo
   MONGO_URI=ваша строка Atlas
   MONGO_DB_NAME=lms_mvp
   JWT_SECRET=длинный случайный секрет
   PORT=10000
6. Запустите деплой.

После этого Render выдаст публичную ссылку, и сайт сможет открыть любой пользователь.

### Railway

1. Создайте новый проект из GitHub.
2. Выберите репозиторий.
3. Добавьте те же переменные окружения.
4. Railway сам определит Node.js-приложение и запустит npm start.

## Важно по безопасности

Файл .env не должен попадать в публичный репозиторий. В репозитории храните только .env.example без реальных паролей.