import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { v4 as uuidv4 } from 'uuid';
import * as bcrypt from 'bcryptjs';
import { dynamo } from '../lib/dynamodb';
import { ok, badRequest } from '../lib/response';
import { User } from '../types/user';
import { QueryCommand, PutCommand } from '@aws-sdk/lib-dynamodb';

export const register = async (event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> => {
    try {
        // 1. Extraemos el body de la petición
        const body = event.body ? JSON.parse(event.body) : {};
        const { email, password, name, role = 'buyer' } = body;

        // 2. Validamos que vengan los datos obligatorios
        if (!email || !password || !name) {
            return badRequest("El email, password y name son requeridos para el registro");
        }

        const tableName = process.env.STAGE === 'local' 
            ? 'taller-users-local' 
            : `taller-users-${process.env.STAGE}`;

        // 3. Verificamos si el usuario ya existe buscando por email en el índice secundario
        const existingUser = await dynamo.send(new QueryCommand({
            TableName: tableName,
            IndexName: 'emailIndex',
            KeyConditionExpression: 'email = :email',
            ExpressionAttributeValues: {
                ':email': email
            }
        }));

        if (existingUser.Items && existingUser.Items.length > 0) {
            return badRequest("El email ya se encuentra registrado");
        }

        // 4. Encriptamos la contraseña (el 10 es el "salt" o nivel de seguridad)
        const hashedPassword = await bcrypt.hash(password, 10);
        const now = new Date().toISOString();

        // 5. Construimos el objeto del nuevo usuario
        const newUser: User = {
            userId: uuidv4(),
            email,
            password: hashedPassword,
            name,
            role,
            createdAt: now,
            updatedAt: now
        };

        // 6. Guardamos el usuario en DynamoDB
        await dynamo.send(new PutCommand({
            TableName: tableName,
            Item: newUser
        }));

        // 7. Quitamos el password del objeto antes de devolverlo por seguridad
        const { password: _, ...userPublic } = newUser;

        return ok({ message: "Usuario creado", user: userPublic });

    } catch (error) {
        console.error("Error al registrar el usuario:", error);
        return {
            statusCode: 500,
            body: JSON.stringify({ message: "Error interno al registrar el usuario" })
        };
    }
};