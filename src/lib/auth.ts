export const getToken = (): string | null =>
  typeof window !== 'undefined' ? localStorage.getItem('admin_token') : null;

export const setToken = (token: string): void => {
  localStorage.setItem('admin_token', token);
};

export const clearToken = (): void => {
  localStorage.removeItem('admin_token');
};
