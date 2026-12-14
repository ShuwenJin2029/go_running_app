import { useState } from 'react';
import { Pressable, StyleSheet, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { supabase } from '@/lib/supabase';

export function SignIn() {
  const theme = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!supabase) {
    return (
      <ThemedView style={styles.container}>
        <ThemedText>
          Supabase isn&apos;t configured. Copy apps/mobile/.env.example to .env.local and fill it in.
        </ThemedText>
      </ThemedView>
    );
  }

  async function submit() {
    setBusy(true);
    setMessage(null);
    const { error } = await supabase!.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) setMessage(error.message);
  }

  const input = [styles.input, { color: theme.text, borderColor: theme.backgroundSelected }];
  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.form}>
        <ThemedText type="subtitle">GO Running</ThemedText>
        <ThemedText themeColor="textSecondary">Sign in with the account you created on the web app.</ThemedText>
        <TextInput
          style={input}
          placeholder="Email"
          placeholderTextColor={theme.textSecondary}
          autoCapitalize="none"
          keyboardType="email-address"
          autoComplete="email"
          value={email}
          onChangeText={setEmail}
        />
        <TextInput
          style={input}
          placeholder="Password"
          placeholderTextColor={theme.textSecondary}
          secureTextEntry
          autoComplete="password"
          value={password}
          onChangeText={setPassword}
          onSubmitEditing={submit}
        />
        <Pressable
          style={[styles.button, { backgroundColor: theme.text, opacity: busy ? 0.5 : 1 }]}
          disabled={busy}
          onPress={submit}>
          <ThemedText style={{ color: theme.background }}>Sign in</ThemedText>
        </Pressable>
        {message && <ThemedText type="small">{message}</ThemedText>}
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', padding: Spacing.four },
  form: { gap: Spacing.three },
  input: { borderWidth: 1, borderRadius: 8, paddingHorizontal: Spacing.three, paddingVertical: 12, fontSize: 16 },
  button: { alignItems: 'center', borderRadius: 8, paddingVertical: 12 },
});
