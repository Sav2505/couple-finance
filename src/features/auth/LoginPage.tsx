import { useState, type FormEvent } from 'react';
import { Alert, Box, Button, IconButton, InputAdornment, TextField, Typography } from '@mui/material';
import AccountBalanceWalletOutlinedIcon from '@mui/icons-material/AccountBalanceWalletOutlined';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import VisibilityOffOutlinedIcon from '@mui/icons-material/VisibilityOffOutlined';
import { api, authTokenKey, getErrorMessage } from '@/services/api';

interface LoginPageProps {
  onAuthenticated: () => void;
}

export function LoginPage({ onAuthenticated }: LoginPageProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const response = await api.post<{ token: string }>('/auth/login', {
        username: username.trim(),
        password,
      });
      localStorage.setItem(authTokenKey, response.data.token);
      onAuthenticated();
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="auth-screen">
      <Box component="section" className="auth-card">
        <Box className="auth-brand">
          <Box className="auth-brand__mark" aria-hidden="true"><AccountBalanceWalletOutlinedIcon /></Box>
          <Box>
            <Typography className="auth-brand__name" component="div">הכסף שלנו</Typography>
            <Typography className="auth-brand__caption" component="div">תמונת מצב זוגית</Typography>
          </Box>
        </Box>

        <Box className="auth-heading">
          <Typography className="auth-heading__eyebrow">החשבון המשותף שלכם</Typography>
          <Typography component="h1">טוב לראות אתכם</Typography>
          <Typography color="text.secondary">התחברו כדי להמשיך לניהול הפיננסי שלכם.</Typography>
        </Box>

        <Box component="form" className="auth-form" onSubmit={handleSubmit}>
          <TextField
            label="שם משתמש"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            autoComplete="username"
            autoFocus
            required
            fullWidth
          />
          <TextField
            label="סיסמה"
            type={showPassword ? 'text' : 'password'}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
            required
            fullWidth
            InputProps={{
              endAdornment: (
                <InputAdornment position="end">
                  <IconButton
                    aria-label={showPassword ? 'הסתרת סיסמה' : 'הצגת סיסמה'}
                    onClick={() => setShowPassword((visible) => !visible)}
                    edge="end"
                  >
                    {showPassword ? <VisibilityOffOutlinedIcon /> : <VisibilityOutlinedIcon />}
                  </IconButton>
                </InputAdornment>
              ),
            }}
          />
          {error && <Alert severity="error">{error}</Alert>}
          <Button type="submit" variant="contained" fullWidth disabled={submitting}>
            {submitting ? 'מתחברים…' : 'כניסה לחשבון'}
          </Button>
        </Box>

        <Typography className="auth-footer">ההתחברות תישאר שמורה במכשיר הזה.</Typography>
      </Box>
    </main>
  );
}