import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, SafeAreaView, TextInput, ActivityIndicator, Image } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';

export default function App() {
  const [activeTab, setActiveTab] = useState('home');
  const [scannedProduct, setScannedProduct] = useState(null);
  const [currentRating, setCurrentRating] = useState(0);
  const [currentComment, setCurrentComment] = useState('');
  
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);
  const [isFetching, setIsFetching] = useState(false); // Nuovo stato per il caricamento da internet
  
  const [myRatings, setMyRatings] = useState([
    { id: 1, barcode: '800111000', name: 'Gocciole Pavesi', category: 'Colazione', rating: 5, date: '2026-03-28', comment: 'Le mie preferite!', image: '[https://images.openfoodfacts.org/images/products/800/111/000/6065/front_it.4.400.jpg](https://images.openfoodfacts.org/images/products/800/111/000/6065/front_it.4.400.jpg)' },
  ]);

  // Funzione aggiornata per usare Open Food Facts e recuperare l'immagine
  const handleBarCodeScanned = async ({ type, data }) => {
    setScanned(true); 
    setIsFetching(true); // Mostra il caricamento
    
    try {
      // Chiamata all'API mondiale e gratuita di Open Food Facts
      const response = await fetch(`https://world.openfoodfacts.org/api/v0/product/${data}.json`);
      const json = await response.json();
      
      let product;
      
      // Controlla se il prodotto esiste nel database globale
      if (json.status === 1 && json.product) {
        product = { 
          barcode: data, 
          // Prende il nome (dà priorità all'italiano se disponibile)
          name: json.product.product_name_it || json.product.product_name || 'Prodotto senza nome', 
          // Prende la prima categoria principale, se esiste
          category: json.product.categories ? json.product.categories.split(',')[0].trim() : 'Senza categoria', 
          // Prende l'immagine frontale del prodotto
          image: json.product.image_front_url || json.product.image_url || null,
          isNew: true 
        };
      } else {
        // Se non lo trova, crea un prodotto generico
        product = { 
          barcode: data, 
          name: `Prodotto Sconosciuto`, 
          category: 'Da classificare', 
          image: null,
          isNew: true 
        };
      }
      
      setScannedProduct(product);
      
      // Controlla se avevamo già salvato questo prodotto nei nostri voti locali
      const existingProduct = myRatings.find(r => r.barcode === data);
      if (existingProduct) {
        setCurrentRating(existingProduct.rating);
        setCurrentComment(existingProduct.comment || '');
      } else {
        setCurrentRating(0);
        setCurrentComment('');
      }
      
    } catch (error) {
      console.error(error);
      alert("Errore di connessione durante la ricerca del prodotto.");
      setScanned(false); // Permette di riprovare
    } finally {
      setIsFetching(false); // Nasconde il caricamento
    }
  };

  const closeScanner = () => {
    setScannedProduct(null);
    setScanned(false);
  };

  const saveRating = () => {
    if (currentRating === 0) return;
    
    const existingIndex = myRatings.findIndex(r => r.barcode === scannedProduct.barcode);
    if (existingIndex >= 0) {
      const updatedRatings = [...myRatings];
      updatedRatings[existingIndex] = {
        ...updatedRatings[existingIndex],
        rating: currentRating,
        comment: currentComment.trim(),
        date: new Date().toISOString().split('T')[0]
      };
      setMyRatings(updatedRatings);
    } else {
      const newRating = {
        id: Date.now(),
        ...scannedProduct,
        rating: currentRating,
        comment: currentComment.trim(),
        date: new Date().toISOString().split('T')[0]
      };
      setMyRatings([newRating, ...myRatings]);
    }
    
    setScannedProduct(null);
    setScanned(false);
    setActiveTab('list');
  };

  const renderStars = (rating, interactive = false) => {
    return (
      <View style={{ flexDirection: 'row' }}>
        {[1, 2, 3, 4, 5].map((star) => (
          <TouchableOpacity 
            key={star} 
            disabled={!interactive}
            onPress={() => interactive && setCurrentRating(star)}
          >
            <Text style={{ fontSize: interactive ? 36 : 16, color: star <= rating ? '#FBBF24' : '#D1D5DB' }}>
              ★
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>SpesaRating</Text>
      </View>

      <View style={styles.mainContent}>
        {activeTab === 'home' && (
          <View style={styles.contentPadding}>
            <View style={styles.statsCard}>
              <Text style={styles.statsTitle}>Le tue Statistiche</Text>
              <Text style={styles.statsText}>Hai valutato {myRatings.length} prodotti finora.</Text>
            </View>
          </View>
        )}

        {activeTab === 'scan' && (
          <View style={styles.scanContainer}>
            {!scannedProduct ? (
              <View style={styles.cameraWrapper}>
                {!permission ? (
                  <Text style={{ color: 'white' }}>Richiesta permessi in corso...</Text>
                ) : !permission.granted ? (
                  <View style={{ alignItems: 'center', padding: 20 }}>
                    <Text style={{ color: 'white', marginBottom: 20, textAlign: 'center' }}>Abbiamo bisogno del tuo permesso per usare la fotocamera.</Text>
                    <TouchableOpacity style={styles.scanButton} onPress={requestPermission}>
                      <Text style={styles.scanButtonText}>CONCEDI PERMESSI</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <CameraView
                    style={StyleSheet.absoluteFillObject}
                    facing="back"
                    onBarcodeScanned={scanned ? undefined : handleBarCodeScanned}
                    barcodeScannerSettings={{
                      barcodeTypes: ["ean13", "ean8", "upc_a", "upc_e", "qr"],
                    }}
                  >
                    <View style={styles.cameraOverlay}>
                      {isFetching ? (
                        <View style={styles.fetchingContainer}>
                          <ActivityIndicator size="large" color="#10B981" />
                          <Text style={{ color: 'white', marginTop: 10, fontWeight: 'bold' }}>Ricerca nel database globale...</Text>
                        </View>
                      ) : (
                        <>
                          <Text style={styles.scanInstructionText}>Inquadra un codice a barre</Text>
                          <View style={styles.scanFrame} />
                        </>
                      )}
                    </View>
                  </CameraView>
                )}
              </View>
            ) : (
              <View style={styles.ratingCard}>
                <TouchableOpacity onPress={closeScanner} style={{ alignSelf: 'flex-end', padding: 5, zIndex: 10 }}>
                  <Text style={{ fontSize: 18, color: '#9CA3AF', fontWeight: 'bold' }}>X</Text>
                </TouchableOpacity>
                
                {/* Visualizzazione Immagine Prodotto */}
                {scannedProduct.image ? (
                  <Image source={{ uri: scannedProduct.image }} style={styles.productImage} resizeMode="contain" />
                ) : (
                  <View style={styles.placeholderImage}>
                    <Text style={{fontSize: 40}}>📦</Text>
                  </View>
                )}
                
                <Text style={styles.productName}>{scannedProduct.name}</Text>
                <Text style={styles.productCategory}>{scannedProduct.category}</Text>
                {scannedProduct.isNew && <Text style={styles.barcodeText}>Codice: {scannedProduct.barcode}</Text>}
                
                <View style={{ marginVertical: 20, alignItems: 'center' }}>
                  {renderStars(currentRating, true)}
                </View>

                <TextInput
                  style={styles.input}
                  placeholder="Aggiungi un commento (opzionale)..."
                  value={currentComment}
                  onChangeText={setCurrentComment}
                  multiline
                />
                
                <TouchableOpacity 
                  style={[styles.saveButton, currentRating === 0 && { backgroundColor: '#ccc' }]} 
                  onPress={saveRating}
                >
                  <Text style={styles.saveButtonText}>
                    {myRatings.some(r => r.barcode === scannedProduct.barcode) ? 'AGGIORNA VOTO' : 'SALVA VOTO'}
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}

        {activeTab === 'list' && (
          <ScrollView style={styles.contentPadding}>
            <Text style={{ fontSize: 20, fontWeight: 'bold', marginBottom: 15 }}>I Miei Prodotti</Text>
            {myRatings.map(item => (
              <View key={item.id} style={styles.listItem}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  {/* Immagine Miniatura nella lista */}
                  {item.image ? (
                    <Image source={{ uri: item.image }} style={styles.listImage} />
                  ) : (
                    <View style={styles.listPlaceholder}><Text>📦</Text></View>
                  )}
                  
                  <View style={{ flex: 1, marginLeft: 15 }}>
                    <Text style={{ fontWeight: 'bold', fontSize: 16 }}>{item.name}</Text>
                    {item.category === 'Da classificare' && <Text style={{ fontSize: 12, color: 'gray' }}>Codice: {item.barcode}</Text>}
                    <View style={{ marginTop: 4 }}>
                      {renderStars(item.rating)}
                    </View>
                  </View>
                </View>
                
                {item.comment ? <Text style={{ fontStyle: 'italic', marginTop: 10, color: '#666', backgroundColor: '#f9fafb', padding: 10, borderRadius: 8 }}>"{item.comment}"</Text> : null}
              </View>
            ))}
          </ScrollView>
        )}
      </View>

      <View style={styles.bottomNav}>
        <TouchableOpacity onPress={() => { setActiveTab('home'); setScanned(false); }} style={styles.navButton}>
          <Text style={{ color: activeTab === 'home' ? '#059669' : 'gray' }}>Home</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => { setActiveTab('scan'); closeScanner(); }} style={styles.scanNavButton}>
          <Text style={{ color: 'white', fontWeight: 'bold' }}>SCAN</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => { setActiveTab('list'); setScanned(false); }} style={styles.navButton}>
          <Text style={{ color: activeTab === 'list' ? '#059669' : 'gray' }}>Lista</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f3f4f6' },
  header: { backgroundColor: 'white', padding: 20, paddingTop: 40 },
  headerTitle: { fontSize: 24, fontWeight: 'bold', color: '#1f2937' },
  mainContent: { flex: 1 },
  contentPadding: { padding: 20 },
  statsCard: { backgroundColor: '#059669', padding: 20, borderRadius: 15 },
  statsTitle: { color: 'white', fontSize: 18, fontWeight: 'bold' },
  statsText: { color: '#d1fae5', marginTop: 5 },
  scanContainer: { flex: 1, backgroundColor: '#111827', justifyContent: 'center', alignItems: 'center' },
  cameraWrapper: { flex: 1, width: '100%', justifyContent: 'center', alignItems: 'center' },
  cameraOverlay: { flex: 1, backgroundColor: 'transparent', justifyContent: 'center', alignItems: 'center' },
  fetchingContainer: { backgroundColor: 'rgba(0,0,0,0.7)', padding: 20, borderRadius: 15, alignItems: 'center' },
  scanInstructionText: { color: 'white', fontSize: 16, fontWeight: 'bold', marginBottom: 20, backgroundColor: 'rgba(0,0,0,0.5)', padding: 10, borderRadius: 10 },
  scanFrame: { width: 250, height: 150, borderWidth: 3, borderColor: '#10B981', borderRadius: 20, backgroundColor: 'transparent' },
  scanButton: { backgroundColor: '#059669', padding: 15, borderRadius: 30 },
  scanButtonText: { color: 'white', fontWeight: 'bold' },
  ratingCard: { backgroundColor: 'white', padding: 20, borderRadius: 20, width: '85%', maxHeight: '90%' },
  productImage: { width: 120, height: 120, alignSelf: 'center', marginBottom: 15, borderRadius: 10 },
  placeholderImage: { width: 120, height: 120, backgroundColor: '#f3f4f6', alignSelf: 'center', justifyContent: 'center', alignItems: 'center', borderRadius: 10, marginBottom: 15 },
  productName: { fontSize: 20, fontWeight: 'bold', textAlign: 'center' },
  productCategory: { color: '#059669', textAlign: 'center', marginBottom: 5, fontSize: 14 },
  barcodeText: { color: '#6B7280', textAlign: 'center', fontSize: 12, marginBottom: 10 },
  input: { backgroundColor: '#f9fafb', borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 10, padding: 10, height: 80, marginBottom: 20, textAlignVertical: 'top' },
  saveButton: { backgroundColor: '#059669', padding: 15, borderRadius: 10, alignItems: 'center' },
  saveButtonText: { color: 'white', fontWeight: 'bold' },
  listItem: { backgroundColor: 'white', padding: 15, borderRadius: 15, marginBottom: 12 },
  listImage: { width: 50, height: 50, borderRadius: 8 },
  listPlaceholder: { width: 50, height: 50, backgroundColor: '#f3f4f6', borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
  bottomNav: { flexDirection: 'row', backgroundColor: 'white', padding: 15, justifyContent: 'space-around', alignItems: 'center', borderTopWidth: 1, borderColor: '#f3f4f6' },
  navButton: { padding: 10 },
  scanNavButton: { backgroundColor: '#059669', paddingVertical: 15, paddingHorizontal: 20, borderRadius: 30, marginTop: -30, shadowColor: '#059669', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 5 }
});
