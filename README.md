# slsk-downloader — Soulseek batch music downloader with Spotify & Apple Music playlist support

**[English](#english) · [Русский](#русский)**

![slsk-downloader: download queue with progress bars](docs/queue.png)

A small self-hosted **Soulseek (slsk) client** in Node.js with a web UI. Paste a list of tracks (`Artist - Title`, one per line) or a **Spotify playlist link** or **Apple Music playlist link**, and it searches the Soulseek network, picks the best file (FLAC or the highest MP3 bitrate) and downloads the whole list for you. You don't need a Spotify API key or an Apple Developer account.

`soulseek` · `slsk` · `soulseek-client` · `soulseek-downloader` · `music-downloader` · `batch-download` · `bulk-download` · `playlist-downloader` · `spotify-playlist-downloader` · `spotify-to-soulseek` · `apple-music-playlist-downloader` · `apple-music-to-soulseek` · `flac` · `mp3` · `lossless` · `dj-tools` · `nodejs` · `self-hosted` · `multilingual`

---

## English

### Features

- **Batch download from Soulseek.** Paste hundreds of tracks at once, one `Artist - Title` per line.
- **Spotify playlists to Soulseek.** Paste an `open.spotify.com/playlist/…` (or album) link and every track goes into the queue.
- **Apple Music playlists to Soulseek.** Paste a `music.apple.com/…/playlist/…` link and it works the same way.
- **No API keys.** Playlists are read from their public pages.
- **Smart file matching.** The artist must appear in the path and the title in the file name, so you don't get wrong versions. Remasters, `feat.` and `Original Mix` are ignored when matching.
- **Picks the best source.** It prefers peers with free slots, FLAC/lossless or the highest bitrate, fast peers and short queues. You can switch on **Prefer FLAC**.
- **Parallel downloads** with automatic fallback to the next peer when one is slow, offline or has a long queue.
- **Automatic retries.** A track gets 3 attempts, 10 minutes apart. On the last attempt it waits in any peer queue.
- **Keeps the queue between restarts.** The queue and history are stored in SQLite (`tracks.db`), so a restart continues where it stopped.
- **Duplicates are skipped.** The same track added twice is downloaded only once.
- **Sharing (optional).** You can share a folder back to the network. Only audio files are shared (`mp3 flac m4a ogg opus wav aiff`). Library databases, playlists and other files stay private.
- **Auto reconnect** with backoff if the Soulseek server drops the connection.
- Web UI on `localhost` with Queue and Done tabs, progress bars, a retry button and deletion. Light and dark themes follow the system.
- **Multilingual UI** (English, Russian). The language is taken from the browser and can be changed in Settings. To add a language, drop a `lang/<code>.json` file next to the others.

### Screenshots

| Done tab | Settings |
|---|---|
| ![Done tab with downloaded tracks](docs/done.png) | ![Settings dialog](docs/settings.png) |

### Requirements

- **Node.js 22.13+** (Node 24 recommended). It uses the built-in `node:sqlite`, so nothing needs compiling.
- A **Soulseek account**. Any username and password work: a new account is created on the first login.

### Quick start

```bash
git clone https://github.com/theShuker/slsk-downloader.git
cd slsk-downloader
npm install
npm start
```

Open **http://localhost:3000** and click **⚙︎ Settings** (Настройки):

| Field | Meaning |
|---|---|
| Soulseek login / password | Your Soulseek username and password. Use a name that nobody else uses. |
| Download folder | Where files go. The default is `./downloads`. |
| Share folder | A folder to share with other users. Leave it empty to share nothing. Only audio files are shared. |
| Language | Interface language. “Same as browser” picks it automatically. |
| Prefer FLAC | Pick FLAC over MP3 when both are available. |

Click **Save and connect**. The status line should change to `online as <name>`.

### Usage

Paste the tracks into the box and click **Download** (Качать). You can mix lines and links:

```
Noisia - Anomaly
Burial - Archangel
https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M
https://music.apple.com/us/playlist/…/pl.…
```

- **Retry failed** puts every track that failed or wasn't found back in the queue.
- **✕** removes a track from the list. A file that already downloaded stays on disk.

### Configuration

- Settings are saved to `config.json`, which is in `.gitignore` because it holds your password.
- Use the environment variable `PORT` to change the port: `PORT=8080 npm start`.
- The server listens only on `127.0.0.1`. Your login and password are not exposed to your network.
- Constants at the top of `server.js` set the tuning: `PARALLEL` (simultaneous downloads, 3 by default), `ATTEMPTS`, `RETRY_DELAY`, `MAX_PLACE` and `MAX_QUEUE_WAIT`.

### Tests

```bash
npm test
```

### Limitations

- Spotify and Apple Music links are read from their public pages, so you get about the **first 100 tracks** of a playlist. Private playlists don't work. Split long playlists or paste the track list as text.
- What you can find depends on what Soulseek users are sharing and who is online right now.

### Dependencies

| Package | What for | License |
|---|---|---|
| [slsk-client](https://github.com/f-hj/slsk-client) | Soulseek protocol: login, search, downloads, sharing | MIT |
| [spotify-url-info](https://github.com/microlinkhq/spotify-url-info) | Reading Spotify playlists without an API key | MIT |
| [invokers-polyfill](https://github.com/keithamus/invokers-polyfill) | `command`/`commandfor` buttons in older browsers, loaded from esm.sh only when missing | MIT |
| [@microsoft/focusgroup-polyfill](https://github.com/Microsoft/polyfills) | Arrow-key navigation in tabs, loaded from esm.sh only when missing | MIT |

Indirect dependencies: `debug`, `ms`, `spotify-uri` (MIT), `himalaya` (ISC). Everything else uses Node.js built-ins (`http`, `node:sqlite`, `fetch`) and plain browser APIs, with no frameworks.

### Disclaimer

This tool is a Soulseek client. Download only music you have the right to download. You are responsible for what you download and share.

---

## Русский

**slsk-downloader** — это клиент **Soulseek** для **пакетной загрузки музыки списками**. Он работает в браузере и поддерживает **скачивание плейлистов Spotify и Apple Music** через Soulseek. Ключи API не нужны.

Вставьте список треков (`Артист - Название`, по одному на строку) или ссылку на плейлист Spotify или Apple Music. Программа ищет каждый трек в сети Soulseek, выбирает лучший файл (FLAC или MP3 с самым высоким битрейтом) и скачивает весь список.

### Возможности

- **Скачивание музыки списками с Soulseek.** Можно вставить сотни треков за раз.
- **Скачивание плейлистов Spotify.** Вставьте ссылку `open.spotify.com/playlist/…`, и все треки встанут в очередь.
- **Скачивание плейлистов Apple Music.** Ссылки `music.apple.com/…/playlist/…` работают так же.
- **Ключи API Spotify и Apple не нужны.**
- **Умный поиск совпадений.** Программа не скачает чужой трек или кривую версию. При сравнении она не учитывает `feat.`, `Remastered` и `Original Mix`.
- **Выбор лучшего источника.** Предпочитает пользователей со свободными слотами, FLAC (lossless) или высокий битрейт, быстрых пиров и короткие очереди. Есть настройка «Предпочитать FLAC».
- **Параллельная загрузка.** Если пир медленный, ушёл офлайн или у него длинная очередь, программа берёт файл у следующего.
- **Автоматический повтор.** На каждый трек 3 попытки с паузой 10 минут. На последней попытке программа ждёт в любой очереди.
- **Очередь сохраняется в SQLite.** После перезапуска загрузка продолжится с того же места.
- **Дубликаты отсекаются.** Один и тот же трек скачается только один раз.
- **Раздача папки (по желанию).** Другим пользователям видны только аудиофайлы. Базы медиатек и прочие файлы не раздаются.
- **Автопереподключение** к серверу Soulseek, если связь пропала.
- **Интерфейс на русском и английском.** Язык берётся из браузера, его можно поменять в настройках. Новый язык добавляется файлом `lang/<код>.json`.

![Интерфейс на русском](docs/queue-ru.png)

### Установка и запуск

Нужен **Node.js 22.13 или новее** (лучше 24) и аккаунт Soulseek. Аккаунт создаётся сам при первом входе с новым логином.

```bash
git clone https://github.com/theShuker/slsk-downloader.git
cd slsk-downloader
npm install
npm start
```

Откройте **http://localhost:3000** и нажмите **⚙︎ Настройки**:

| Поле | Что это |
|---|---|
| Логин Soulseek / Пароль | Ваш аккаунт Soulseek. Логин должен быть уникальным: если под ним зайдёт кто-то ещё, сессию выбьет. |
| Куда качать | Папка для загрузок. По умолчанию `./downloads`. |
| Расшарить папку | Папка для раздачи. Если оставить поле пустым, программа ничего не раздаёт. |
| Язык | Язык интерфейса. «Как в браузере» — выбрать автоматически. |
| Предпочитать FLAC | Брать FLAC, если есть и FLAC, и MP3. |

Нажмите **«Сохранить и подключиться»**. В статусе должно появиться `online as <логин>`.

### Как пользоваться

Вставьте в поле строки вида `Артист - Название` и/или ссылки на плейлисты, затем нажмите **«Качать»**.

- **«Повторить неудачные»** заново ставит в очередь треки, которые не нашлись или не скачались.
- **✕** убирает трек из списка. Уже скачанный файл остаётся на диске.

### Настройка

- Настройки хранятся в `config.json`. Файл добавлен в `.gitignore`, потому что в нём лежит пароль.
- Порт меняется так: `PORT=8080 npm start`.
- Сервер слушает только `127.0.0.1`, то есть доступен только с вашего компьютера.
- Параметры работы задаются константами в начале `server.js`: `PARALLEL` (сколько треков качать одновременно), `ATTEMPTS`, `RETRY_DELAY`, `MAX_PLACE` и `MAX_QUEUE_WAIT`.

### Ограничения

- Из плейлиста Spotify или Apple Music программа берёт примерно **первые 100 треков**, потому что читает публичную страницу. Приватные плейлисты не поддерживаются.
- Найдётся ли трек, зависит от того, что раздают пользователи Soulseek, которые сейчас в сети.

### Зависимости

`slsk-client` (протокол Soulseek), `spotify-url-info` (плейлисты Spotify без API-ключа). Ещё два полифила грузятся с esm.sh, только если браузер сам не умеет: `invokers-polyfill` и `@microsoft/focusgroup-polyfill`. Все под MIT, косвенные зависимости под MIT и ISC. Подробности в [таблице выше](#dependencies).

### Отказ от ответственности

Скачивайте только ту музыку, на которую у вас есть права. За то, что вы скачиваете и раздаёте, отвечаете вы.

---

**Keywords:** soulseek downloader, soulseek batch download, soulseek playlist downloader, download spotify playlist from soulseek, spotify to soulseek, apple music to soulseek, spotify playlist to flac, apple music playlist to mp3, slsk client nodejs, bulk music downloader, flac downloader, dj music downloader, скачать музыку с soulseek, скачивание музыки списком, скачать плейлист spotify, скачать плейлист apple music, загрузчик музыки soulseek, клиент soulseek.

License: [MIT](LICENSE)
