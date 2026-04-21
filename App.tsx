import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system/legacy';

// TODO: We'll fix this URL in the next step. For now it won't work from your phone.
const BACKEND_URL = 'http://localhost:8787';

export default function App() {
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);

  async function takePhoto() {
    // Ask for camera permission
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Permission needed', 'Please allow camera access.');
      return;
    }

    // Open camera
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.7, // moderate compression so upload is faster
    });

    if (result.canceled) return;

    const uri = result.assets[0].uri;
    setPhotoUri(uri);
    setResultUrl(null); // clear previous result
  }

  async function generateColoringPage() {
    if (!photoUri) return;

    setIsGenerating(true);
    try {
      // Read the photo as base64
      const base64 = await FileSystem.readAsStringAsync(photoUri, {
        encoding: FileSystem.EncodingType.Base64,
      });

      // Send to our Worker backend
      const response = await fetch(BACKEND_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image_base64: base64 }),
      });

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Backend error: ${errText}`);
      }

      const data = (await response.json()) as {
        image_url?: string;
        error?: string;
      };
      if (data.error) {
        throw new Error(data.error);
      }
      if (!data.image_url) {
        throw new Error('No image URL returned');
      }

      setResultUrl(data.image_url);
    } catch (err) {
      Alert.alert('Generation failed', String(err));
    } finally {
      setIsGenerating(false);
    }
  }

  function reset() {
    setPhotoUri(null);
    setResultUrl(null);
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle='dark-content' />
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.title}>Coloring Booth</Text>

        {!photoUri && (
          <TouchableOpacity style={styles.primaryButton} onPress={takePhoto}>
            <Text style={styles.primaryButtonText}>Take Photo</Text>
          </TouchableOpacity>
        )}

        {photoUri && (
          <>
            <Text style={styles.label}>Original</Text>
            <Image
              source={{ uri: photoUri }}
              style={styles.image}
              resizeMode='contain'
            />

            {!resultUrl && !isGenerating && (
              <>
                <TouchableOpacity
                  style={styles.primaryButton}
                  onPress={generateColoringPage}
                >
                  <Text style={styles.primaryButtonText}>
                    Generate Coloring Page
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.secondaryButton}
                  onPress={reset}
                >
                  <Text style={styles.secondaryButtonText}>Retake</Text>
                </TouchableOpacity>
              </>
            )}

            {isGenerating && (
              <View style={styles.loadingBox}>
                <ActivityIndicator size='large' />
                <Text style={styles.loadingText}>
                  Generating... this takes ~10 seconds
                </Text>
              </View>
            )}

            {resultUrl && (
              <>
                <Text style={styles.label}>Coloring Page</Text>
                <Image
                  source={{ uri: resultUrl }}
                  style={styles.image}
                  resizeMode='contain'
                />
                <TouchableOpacity style={styles.primaryButton} onPress={reset}>
                  <Text style={styles.primaryButtonText}>Start Over</Text>
                </TouchableOpacity>
              </>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  scroll: { padding: 20, alignItems: 'center' },
  title: { fontSize: 28, fontWeight: 'bold', marginVertical: 20 },
  label: {
    fontSize: 16,
    fontWeight: '600',
    marginTop: 16,
    marginBottom: 8,
    alignSelf: 'flex-start',
  },
  image: {
    width: '100%',
    aspectRatio: 1,
    backgroundColor: '#f0f0f0',
    borderRadius: 8,
  },
  primaryButton: {
    backgroundColor: '#000',
    paddingVertical: 16,
    paddingHorizontal: 32,
    borderRadius: 8,
    marginTop: 16,
    width: '100%',
    alignItems: 'center',
  },
  primaryButtonText: { color: '#fff', fontSize: 18, fontWeight: '600' },
  secondaryButton: {
    paddingVertical: 12,
    paddingHorizontal: 24,
    marginTop: 8,
  },
  secondaryButtonText: { color: '#666', fontSize: 16 },
  loadingBox: { marginTop: 24, alignItems: 'center' },
  loadingText: { marginTop: 12, color: '#666' },
});
