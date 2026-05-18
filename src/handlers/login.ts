import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import * as bcrypt from 'bcryptjs';
import { dynamo } from '../lib/dynamodb';
import { ok, badRequest, unauthorized, internalError } from '../lib/response';
import { generateAccessToken, generateRefreshToken } from '../lib/jwt';
import { QueryCommand, PutCommand } from '@aws-sdk/lib-dynamodb';

export const login = async (event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> => {
    try {
        const body = event.body ? JSON.parse(event.body) : {};
        const { email, password } = body;

        if (!email || !password) {
            return badRequest("El email y password son requeridos");
        }

        const tableName = process.env.STAGE === 'local' 
            ? 'taller-users-local' 
            : `taller-users-${process.env.STAGE}`;

        const refreshTokensTable = process.env.STAGE === 'local'
            ? 'taller-refresh-tokens-local'
            : `taller-refresh-tokens-${process.env.STAGE}`;

        // 1. Buscamos al usuario por email
        const existingUser = await dynamo.send(new QueryCommand({
            TableName: tableName,
            IndexName: 'emailIndex',
            KeyConditionExpression: 'email = :email',
            ExpressionAttributeValues: {
                ':email': email
            }
        }));

        if (!existingUser.Items || existingUser.Items.length === 0) {
            return unauthorized("Credenciales inválidas");
        }

        const user = existingUser.Items[0];

        // 2. Validamos el password
        const isValidPassword = await bcrypt.compare(password, user.password);
        
        if (!isValidPassword) {
            return unauthorized("Credenciales inválidas");
        }

        // 3. Generamos los tokens
        const payload = {
            userId: user.userId,
            email: user.email,
            role: user.role
        };

        const accessToken = generateAccessToken(payload);
        const refreshToken = generateRefreshToken(payload);

        // 4. Guardamos el refresh token en DynamoDB (expira en 7 días)
        const expiresAt = Math.floor(Date.now() / 1000) + (7 * 24 * 60 * 60);

        await dynamo.send(new PutCommand({
            TableName: refreshTokensTable,
            Item: {
                token: refreshToken,
                userId: user.userId,
                expiresAt: expiresAt
            }
        }));

        // 5. Retornamos los tokens
        return ok({
            message: "Login exitoso",
            accessToken,
            refreshToken
        });

    } catch (error) {
        console.error("Error en login:", error);
        return internalError();
    }
};