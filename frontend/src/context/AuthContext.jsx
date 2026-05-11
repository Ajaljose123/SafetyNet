import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../services/api';
import { jwtDecode } from 'jwt-decode';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(() => {
        const savedUser = localStorage.getItem('user');
        return savedUser ? JSON.parse(savedUser) : null;
    });

    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const checkAuth = async () => {
            const savedUser = localStorage.getItem('user');
            if (savedUser) {
                try {
                    const res = await api.get('/auth/me');
                    // Ensure we keep the existing token when updating from /me
                    const token = JSON.parse(savedUser).token;
                    setUser({ ...res.data, token });
                } catch {
                    localStorage.removeItem('user');
                    setUser(null);
                }
            }
            setLoading(false);
        };
        checkAuth();
    }, []);

    const logout = useCallback(async () => {
        try {
            // Call backend logout to invalidate session if needed
            await api.post('/auth/logout');
        } catch {
            // Even if backend logout fails, continue with local cleanup
            console.warn('Backend logout failed, proceeding with local cleanup');
        } finally {
            // Always clear local storage and user state
            localStorage.removeItem('user');
            setUser(null);
            window.location.href = 'http://localhost:5173/login';
        }
    }, []);

    // Automatic logout when session (JWT) expires
    useEffect(() => {
        let logoutTimer;
        if (user && user.token) {
            try {
                const decodedToken = jwtDecode(user.token);
                const currentTime = Date.now();
                // token exp is in seconds
                const expirationTime = decodedToken.exp * 1000;
                
                if (expirationTime <= currentTime) {
                    // Token is already expired
                    logout();
                } else {
                    // Set timeout for when token expires
                    const remainingTime = expirationTime - currentTime;
                    // setTimeout limit is 2147483647 ms (approx 24.8 days)
                    const maxTimeout = 2147483647;
                    logoutTimer = setTimeout(() => {
                        logout();
                    }, Math.min(remainingTime, maxTimeout));
                }
            } catch (error) {
                console.error("Invalid token format", error);
                logout();
            }
        }
        
        return () => {
            if (logoutTimer) {
                clearTimeout(logoutTimer);
            }
        };
    }, [user, logout]);

    // Inactivity Timeout (e.g., 15 minutes)
    useEffect(() => {
        if (!user) return;

        let inactivityTimer;
        const TIMEOUT_DURATION = 15 * 60 * 1000; // 15 minutes

        const resetTimer = () => {
            if (inactivityTimer) clearTimeout(inactivityTimer);
            inactivityTimer = setTimeout(() => {
                console.log('User inactive for 15 minutes, logging out...');
                logout();
            }, TIMEOUT_DURATION);
        };

        const activityEvents = [
            'mousedown', 'mousemove', 'keypress', 
            'scroll', 'touchstart', 'click'
        ];

        // Initialize timer
        resetTimer();

        // Add event listeners
        activityEvents.forEach(event => {
            window.addEventListener(event, resetTimer);
        });

        return () => {
            if (inactivityTimer) clearTimeout(inactivityTimer);
            activityEvents.forEach(event => {
                window.removeEventListener(event, resetTimer);
            });
        };
    }, [user, logout]);

    const login = async (email, password) => {
        const res = await api.post('/auth/login', { email, password });
        if (res.data) {
            localStorage.setItem('user', JSON.stringify(res.data));
            setUser(res.data);
        }
        return res.data;
    };

    const registerUser = async (userData) => {
        const res = await api.post('/auth/register', userData);
        if (res.data) {
            localStorage.setItem('user', JSON.stringify(res.data));
            setUser(res.data);
        }
        return res.data;
    };


    const updateUser = (updatedData) => {
        setUser(prevUser => {
            const newUserObj = { ...prevUser, ...updatedData };
            localStorage.setItem('user', JSON.stringify(newUserObj));
            return newUserObj;
        });
    };

    return (
        <AuthContext.Provider value={{ user, loading, login, registerUser, logout, updateUser }}>
            {!loading && children}
        </AuthContext.Provider>
    );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext);