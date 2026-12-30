import { IdentityCleanupService } from './identity-cleanup.service';

const deleteUser = jest.fn();
jest.mock('firebase-admin', () => ({ auth: () => ({ deleteUser: (uid: string) => deleteUser(uid) }) }));

describe('IdentityCleanupService', () => {
    const repo = { findExpired: async () => [{ uid: 'lab_1', email: 'lab_1@demo.lab' }], delete: jest.fn() };
    const service = new IdentityCleanupService(repo as any, { deleteByUserId: async () => 0 } as any, { cleanupUserData: jest.fn() } as any);

    beforeEach(() => repo.delete.mockClear());

    it('finishes the cleanup when the Firebase account does not exist', async () => {
        deleteUser.mockRejectedValue(Object.assign(new Error('missing'), { code: 'auth/user-not-found' }));

        await expect(service.cleanupExpiredUsers()).resolves.toMatchObject({ succeeded: 1, failed: 0 });
        expect(repo.delete).toHaveBeenCalledTimes(1);
    });

    it('keeps the document when Firebase fails for another reason', async () => {
        deleteUser.mockRejectedValue(Object.assign(new Error('down'), { code: 'auth/internal-error' }));

        await expect(service.cleanupExpiredUsers()).resolves.toMatchObject({ succeeded: 0, failed: 1 });
        expect(repo.delete).not.toHaveBeenCalled();
    });
});
