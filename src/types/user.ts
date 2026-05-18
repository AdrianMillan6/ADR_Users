export interface User {
    userId: string;
    email: string;
    password?: string; // Es opcional porque a veces lo quitaremos antes de devolverlo
    name: string;
    role: 'buyer' | 'seller'; // Restringimos los roles posibles
    createdAt: string;
    updatedAt: string;
}