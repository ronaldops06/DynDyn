import BackgroundFetch from 'react-native-background-fetch';
import {loadAllTrash} from "../controller/synchronization.controller";
import {log} from "../logger";

export async function initBackgroundFetch() {
    await BackgroundFetch.configure(
        {
            minimumFetchInterval: 15, // minutos (o mínimo é 15, senão não roda)
            stopOnTerminate: false,   // continua mesmo se o app for encerrado
            startOnBoot: true,        // inicia com o sistema
            enableHeadless: true,     // permite rodar sem interface
        },
        async (taskId) => {
            try {
                await loadAllTrash();
            } catch (error) {
                await log('[BackgroundFetch] Erro ao sincronizar exclusões:', error);
            } finally {
                BackgroundFetch.finish(taskId);
            }
        },
        (error) => log('[BackgroundFetch] Erro:', error)
    );

    await BackgroundFetch.start();
}