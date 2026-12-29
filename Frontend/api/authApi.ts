
import api from "./axios";

export interface Admin {
  id: string;
  email: string;
  role: string;
}

export const loginApi = (email: string, password: string) => {
  return api.post("/auth/login", {
    email,
    password,
  });
};

export const logoutApi = () => {
  return api.post("/auth/logout");
};

export const meApi = () => {
  return api.get("/auth/me");
};

export const forgotPasswordApi = (email: string) => {
  return api.post("/auth/forgot-password", {
    email,
  });
};

export const resetPasswordApi = (
  token: string,
  newPassword: string
) => {
  return api.post("/auth/reset-password", {
    token,
    newPassword,
  });
};

export const changePasswordApi = (
  currentPassword: string,
  newPassword: string
) => {
  return api.post("/auth/change-password", {
    currentPassword,
    newPassword,
  });
};
