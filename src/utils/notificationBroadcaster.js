import jwt from 'jsonwebtoken';

const clients = new Set();

export function addClient(res, user) {
    const client = { res, user };
    clients.add(client);
    res.on('close', () => {
        clients.delete(client);
    });
    return client;
}

export function broadcastNotification(notification) {
    // notification: object with recipient_id (ObjectId) or recipient_role
    for (const client of clients) {
        try {
            const { res, user } = client;
            // If notification is targeted to a role
            if (notification.recipient_role) {
                if (user.role && user.role === notification.recipient_role) {
                    sendEvent(res, notification);
                }
                continue;
            }
            // If targeted to a specific user id
            if (notification.recipient_id) {
                const nid = String(notification.recipient_id);
                if (user && String(user.sub) === nid) {
                    sendEvent(res, notification);
                }
            }
        } catch (e) {
            // ignore per-client errors
            console.warn('SSE broadcast error:', e.message || e);
        }
    }
}

function sendEvent(res, data) {
    try {
        res.write(`data: ${JSON.stringify(data)}\n\n`);
    } catch (e) {
        // ignore
    }
}


