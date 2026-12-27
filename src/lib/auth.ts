import { initAuth, destroyAuth } from './stores/auth';

// Compatibility entry point. Both initializers share one subscription.
export function initAuthListener() {
    initAuth();
    return destroyAuth;
}
