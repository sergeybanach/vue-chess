# Шахматы на Vue 3

Доска для игры вдвоём за одним компьютером. Разрешены только ходы по правилам.

## Запуск на Arch Linux

```bash
sudo pacman -S --needed docker docker-compose docker-buildx
sudo systemctl enable --now docker.service

cd vue-chess
sudo docker compose up -d --build
```

Откройте http://localhost:8080. Остановить: `sudo docker compose down`.

Чтобы обходиться без `sudo`: `sudo usermod -aG docker $USER`, затем выйти и войти
снова. Учтите, что группа `docker` фактически даёт права root.

## Разработка (hot reload)

```bash
sudo docker compose --profile dev up dev
```

Откройте http://localhost:5173.

## Что умеет

- ход кликом, перетаскиванием или с клавиатуры, подсветка допустимых клеток
- шах, мат, пат, рокировка, взятие на проходе, выбор фигуры при превращении
- ничьи: мало материала, троекратное повторение, 50 ходов (объявляются автоматически)
- отмена хода, переворот доски, список ходов, FEN
- партия сохраняется в браузере

Правила проверяет библиотека [chess.js](https://github.com/jhlywa/chess.js).
Фигуры: набор Cburnett из пакета cm-chessboard, CC BY-SA 3.0.

Порт слушает только `127.0.0.1`. Чтобы открыть доступ из локальной сети,
замените в `compose.yaml` `"127.0.0.1:8080:80"` на `"8080:80"`.
