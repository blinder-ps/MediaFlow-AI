export type SettingsState = {
  profile: {
    name: string;
    email: string;
  };
  integrations: {
    apiKey: string;
    webhookUrl: string;
  };
};

