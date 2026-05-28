const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = 3000;

// publicフォルダ内のファイルを静的ファイルとして配信
app.use(express.static(path.join(__dirname, 'public')));

io.on('connection', (socket) => {
    console.log('プレイヤーが接続しました:', socket.id);

    socket.on('disconnect', () => {
        console.log('プレイヤーが切断しました:', socket.id);
    });
});

server.listen(PORT, () => {
    console.log(`サーバーが起動しました！ http://localhost:${PORT} にアクセスしてください。`);
});