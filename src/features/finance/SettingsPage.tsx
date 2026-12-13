import { useEffect, useState, type FormEvent } from 'react';
import { Alert, Box, Button, MenuItem, Stack, TextField, Typography } from '@mui/material';
import SaveOutlinedIcon from '@mui/icons-material/SaveOutlined';
import { currencyOptions } from '@/constants/walletTypes';
import type { AppSettings, SettingsInput } from '@/types/finance';

interface SettingsPageProps {
  settings: AppSettings;
  saving: boolean;
  onSave: (input: SettingsInput) => Promise<boolean>;
}

export function SettingsPage({ settings, saving, onSave }: SettingsPageProps) {
  const [partnerOneName, setPartnerOneName] = useState(settings.partnerOneName);
  const [partnerTwoName, setPartnerTwoName] = useState(settings.partnerTwoName);
  const [currency, setCurrency] = useState(settings.currency);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setPartnerOneName(settings.partnerOneName);
    setPartnerTwoName(settings.partnerTwoName);
    setCurrency(settings.currency);
  }, [settings]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaved(await onSave({ partnerOneName: partnerOneName.trim(), partnerTwoName: partnerTwoName.trim(), currency }));
  }

  return (
    <Box className="page-content settings-page">
      <Box className="page-heading">
        <Typography variant="h1" component="h1">הגדרות</Typography>
        <Typography color="text.secondary">פרטים שיעזרו להתאים את התצוגה שלכם.</Typography>
      </Box>

      <Box component="form" onSubmit={handleSubmit} className="settings-form">
        <Typography variant="h2" component="h2">שמות בני הזוג</Typography>
        <Stack spacing={2}>
          <TextField
            label="שם בן/בת זוג 1"
            value={partnerOneName}
            onChange={(event) => { setPartnerOneName(event.target.value); setSaved(false); }}
            inputProps={{ maxLength: 40 }}
          />
          <TextField
            label="שם בן/בת זוג 2"
            value={partnerTwoName}
            onChange={(event) => { setPartnerTwoName(event.target.value); setSaved(false); }}
            inputProps={{ maxLength: 40 }}
          />
          <TextField
            select
            label="מטבע"
            value={currency}
            onChange={(event) => { setCurrency(event.target.value); setSaved(false); }}
          >
            {currencyOptions.map((option) => <MenuItem key={option.value} value={option.value}>{option.label}</MenuItem>)}
          </TextField>
          <Box>
            <Button type="submit" variant="contained" startIcon={<SaveOutlinedIcon />} disabled={saving}>
              {saving ? 'שומר…' : 'שמירת הגדרות'}
            </Button>
          </Box>
          {saved && <Alert severity="success">ההגדרות נשמרו.</Alert>}
        </Stack>
      </Box>

      <Box className="settings-about">
        <Typography variant="h2" component="h2">על המערכת</Typography>
        <Typography color="text.secondary">
          המערכת שומרת סכומים ופרטים תיאוריים בלבד. אין לשמור כאן פרטי התחברות, מספרי חשבון או פרטי כרטיס.
        </Typography>
        <Typography color="text.secondary">
          JSON Server אינו מספק אימות או הרשאות. יש להגביל את הגישה לשרת ולהשתמש במידע שאינו רגיש.
        </Typography>
      </Box>
    </Box>
  );
}