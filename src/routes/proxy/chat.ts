import { TwitchChatServer } from '../../utils/chat/twitchChatServer';
import ws from 'ws';

const twitchChatServer = new TwitchChatServer();
export const wsServer = new ws.Server({
    noServer: true,
    maxPayload: 1024, // clients only ever send a short JOIN line
});
twitchChatServer.startWebSocketServer(wsServer);
