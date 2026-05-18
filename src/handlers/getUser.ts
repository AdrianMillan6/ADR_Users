import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { dynamo } from '../lib/dynamodb';
import { ok, notFound, internalError } from '../lib/response';
import { GetCommand } from '@aws-sdk/lib-dynamodb';

export const getUser = async (event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> => {
    try {
        const userId = event.pathParameters?.id;

        if (!userId) {
            return notFound("Usuario no encontrado");
        }

        const tableName = process.env.STAGE === 'local' 
            ? 'taller-users-local' 
            : `taller-users-${process.env.STAGE}`;

        const existingUser = await dynamo.send(new GetCommand({
            TableName: tableName,
            Key: {
                userId: userId
            }
        }));

        if (!existingUser.Item) {
            return notFound("Usuario no encontrado en base de datos");
        }

        // ¡Importante! Creamos una copia del usuario y le borramos la contraseña antes de enviarlo
        const userPublic = { ...existingUser.Item };
        delete userPublic.password;

        return ok({
            user: userPublic
        });

    } catch (error) {
        console.error("Error en getUser:", error);
        return internalError();
    }
};