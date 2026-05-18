import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";

// Verificamos si estamos en ambiente local
const stage = process.env.STAGE;

// Creamos el cliente base
const client = new DynamoDBClient(
    stage === 'local' 
        ? { endpoint: 'http://localhost:4566', region: 'us-east-1' } 
        : {}
);

// Exportamos el cliente convertido (DocumentClient) 
// que hace que sea más fácil leer y escribir JSON[].
export const dynamo = DynamoDBDocumentClient.from(client);