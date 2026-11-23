const {
  SecretsManagerClient,
  GetSecretValueCommand,
} = require("@aws-sdk/client-secrets-manager");

async function loadSecrets() {
  if (process.env.NODE_ENV !== "production") return;

  const secretId = process.env.AWS_SECRET_ID?.trim();
  const region = process.env.AWS_REGION || "us-east-1";

  if (!secretId) {
    throw new Error("AWS_SECRET_ID is required");
  }

  const client = new SecretsManagerClient({ region });

  try {
    const response = await client.send(
      new GetSecretValueCommand({
        SecretId: secretId,
      }),
    );

    if (!response.SecretString) {
      throw new Error("SecretString is missing");
    }

    const secrets = JSON.parse(response.SecretString);
    if (!secrets || typeof secrets !== "object" || Array.isArray(secrets)) {
      throw new Error("Invalid secret format");
    }

    const keys = ["DATABASE_PASSWORD", "JWT_SECRET"];
    for (const key of keys) {
      if (typeof secrets[key] !== "string" || !secrets[key].trim()) {
        throw new Error(`Missing or invalid secret field: ${key}`);
      }
    }

    // DATABASE stays in the environment; ignore other services' secret fields.
    process.env.DATABASE_PASSWORD = secrets.DATABASE_PASSWORD;
    process.env.JWT_SECRET = secrets.JWT_SECRET;
  } catch (error) {
    throw new Error("Unable to load auth secrets", {
      cause: error,
    });
  } finally {
    client.destroy();
  }
}

module.exports = { loadSecrets };
