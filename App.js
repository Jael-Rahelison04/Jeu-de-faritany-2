import React, { useState, useEffect } from 'react';
import { StyleSheet, View, TouchableOpacity, Text, SafeAreaView, Dimensions, ScrollView } from 'react-native';
import Svg, { Path } from 'react-native-svg';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export default function App() {
  const [gridSize, setGridSize] = useState(10);
  const [grid, setGrid] = useState(Array(10).fill(null).map(() => Array(10).fill(null)));
  const [currentPlayer, setCurrentPlayer] = useState(1);
  const [scoreBlue, setScoreBlue] = useState(0);
  const [scoreRed, setScoreRed] = useState(0);
  const [capturedLines, setCapturedLines] = useState([]);
  // À placer avec les autres states (en haut)
  const [winner, setWinner] = useState(null);

  // MODIFICATION : On fige la taille des cellules sur la base de la grille initiale (10)
  // pour que la grille ne rétrécisse pas visuellement quand on ajoute des lignes.
  const initialSize = 10; 
  const cellSize = Math.min(40, (SCREEN_WIDTH - 60) / (initialSize - 1));
   
  // 4 Directions pour correspondre au dessin papier
  const DIRECTIONS = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [-1, 1], [1, -1], [1, 1]];

  // NOUVELLE LOGIQUE : Surveillance de l'état du jeu pour l'extension
  useEffect(() => {
  const isGridFull = grid.every(row => row.every(cell => cell !== null));
    
    if (isGridFull) {
      if (scoreBlue === scoreRed) {
        // Cas d'égalité : on agrandit
        expandGrid();
      } else {
        // Cas de victoire : on désigne le vainqueur
        const finalWinner = scoreBlue > scoreRed ? 'BLEU' : 'ROUGE';
        setWinner(finalWinner);
      }
    }
  }, [grid, scoreBlue, scoreRed]);

  const expandGrid = () => {
    const additional = 4;
    const newSize = gridSize + additional;
    
    // Création de la nouvelle grille agrandie
    // On copie les anciennes valeurs et on laisse null les nouvelles zones (bas et droite)
    const newGrid = Array(newSize).fill(null).map((_, r) => 
      Array(newSize).fill(null).map((_, c) => {
        if (r < gridSize && c < gridSize) {
          return grid[r][c]; // Conserver l'existant
        }
        return null; // Nouveaux points vides
      })
    );

    setGridSize(newSize);
    setGrid(newGrid);
    // Le jeu continue, on ne reset pas les scores ni le joueur actuel
  };

  const resetGame = () => {
    setGridSize(10); // Retour à la taille initiale
    setGrid(Array(10).fill(null).map(() => Array(10).fill(null)));
    setScoreBlue(0);
    setScoreRed(0);
    setCapturedLines([]);
    setCurrentPlayer(1);
    setWinner(null);
  };

  const isPointInPolygon = (point, polygon) => {
    let x = point.c, y = point.r;
    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      let xi = polygon[i].c, yi = polygon[i].r;
      let xj = polygon[j].c, yj = polygon[j].r;
      let intersect = ((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi);
      if (intersect) inside = !inside;
    }
    return inside;
  };

  const findShortestCycle = (startNode, targetColor, currentGrid) => {
    const neighbors = [];
    // On identifie les voisins de même couleur
    for (const [dr, dc] of DIRECTIONS) {
      const nr = startNode.r + dr;
      const nc = startNode.c + dc;
      if (nr >= 0 && nr < gridSize && nc >= 0 && nc < gridSize && currentGrid[nr][nc] === targetColor) {
        neighbors.push({ r: nr, c: nc });
      }
    }

    if (neighbors.length < 2) return null;

    let bestCycle = null;

    // Pour chaque paire de voisins, on cherche le chemin le plus court entre eux
    // sans repasser par le point de départ.
    for (let i = 0; i < neighbors.length; i++) {
      for (let j = i + 1; j < neighbors.length; j++) {
        const path = bfsPath(neighbors[i], neighbors[j], startNode, targetColor, currentGrid);
        if (path) {
          const fullCycle = [startNode, ...path];
          if (!bestCycle || fullCycle.length < bestCycle.length) {
            bestCycle = fullCycle;
          }
        }
      }
    }
    return bestCycle;
  };

  const bfsPath = (start, target, forbidden, color, currentGrid) => {
    const queue = [[start]];
    const visited = new Set([`${start.r},${start.c}`, `${forbidden.r},${forbidden.c}`]);

    while (queue.length > 0) {
      const path = queue.shift();
      const curr = path[path.length - 1];

      if (curr.r === target.r && curr.c === target.c) return path;

      for (const [dr, dc] of DIRECTIONS) {
        const nr = curr.r + dr;
        const nc = curr.c + dc;
        const key = `${nr},${nc}`;

        if (nr >= 0 && nr < gridSize && nc >= 0 && nc < gridSize && 
            currentGrid[nr][nc] === color && !visited.has(key)) {
          visited.add(key);
          queue.push([...path, { r: nr, c: nc }]);
        }
      }
    }
    return null;
  };

  // 2. LOGIQUE DE CAPTURE AVEC NETTOYAGE (handlePress mis à jour)
  const handlePress = (row, col) => {
    if (grid[row][col]) return;

    const newGrid = grid.map(r => [...r]);
    newGrid[row][col] = currentPlayer;
    const opponent = currentPlayer === 1 ? 2 : 1;

    const cycle = findShortestCycle({ r: row, c: col }, currentPlayer, newGrid);

    if (cycle) {
      let freshEnemyPoints = [];
      let pointsToMark = [];

      for (let r = 0; r < gridSize; r++) {
        for (let c = 0; c < gridSize; c++) {
          if (isPointInPolygon({ r, c }, cycle)) {
            const val = newGrid[r][c];
            if (val === opponent) {
              freshEnemyPoints.push({ r, c });
              pointsToMark.push({ r, c });
            } else if (val === null) {
              pointsToMark.push({ r, c });
            }
          }
        }
      }

      if (freshEnemyPoints.length > 0) {
        // MISE À JOUR DU SCORE
        if (currentPlayer === 1) setScoreBlue(s => s + freshEnemyPoints.length);
        else setScoreRed(s => s + freshEnemyPoints.length);

        // MARQUAGE DANS LA GRILLE
        pointsToMark.forEach(p => {
          newGrid[p.r][p.c] = currentPlayer === 1 ? 'capturedByBlue' : 'capturedByRed';
        });

        // --- LOGIQUE DE NETTOYAGE / FUSION ---
        // On retire les anciens cycles qui sont maintenant DANS le nouveau cycle
        const cleanedCapturedLines = capturedLines.filter(oldLine => {
          // Si TOUS les points de l'ancienne ligne sont dans le nouveau polygone, on la supprime
          const isEnclosed = oldLine.points.every(pt => isPointInPolygon(pt, cycle));
          return !isEnclosed;
        });

        const newCapture = {
          points: cycle,
          color: currentPlayer === 1 ? 'blue' : 'red'
        };
        
        setCapturedLines([...cleanedCapturedLines, newCapture]);
      }
    }

    setGrid(newGrid);
    setCurrentPlayer(opponent);
  };

  const generateArcPath = (cycle, cellSize) => {
    if (!cycle || cycle.length < 3) return "";

    let d = `M ${cycle[0].c * cellSize} ${cycle[0].r * cellSize}`;
    
    const curveIntensity = 12; 

    let sumC = 0, sumR = 0;
    for (let p of cycle) {
      sumC += p.c;
      sumR += p.r;
    }
    const centerX = (sumC / cycle.length) * cellSize;
    const centerY = (sumR / cycle.length) * cellSize;

    for (let i = 0; i < cycle.length; i++) {
      const p1 = cycle[i];
      const p2 = cycle[(i + 1) % cycle.length];

      const x1 = p1.c * cellSize;
      const y1 = p1.r * cellSize;
      const x2 = p2.c * cellSize;
      const y2 = p2.r * cellSize;

      // 2. Détecter si le mouvement est diagonal
      // Si on se déplace à la fois sur l'axe X et Y, c'est une diagonale
      const isDiagonal = Math.abs(p1.c - p2.c) === 1 && Math.abs(p1.r - p2.r) === 1;

      if (!isDiagonal) {
        // --- MOUVEMENT HORIZONTAL OU VERTICAL ---
        // On trace une simple ligne droite avec la commande L
        d += ` L ${x2} ${y2}`;
      } else {
        // --- MOUVEMENT DIAGONAL ---
        // On trace un arc courbé vers l'extérieur avec la commande Q
        const midX = (x1 + x2) / 2;
        const midY = (y1 + y2) / 2;
        
        const dx = x2 - x1;
        const dy = y2 - y1;
        const len = Math.sqrt(dx * dx + dy * dy);
        
        // Vecteur perpendiculaire de base (nx, ny)
        let nx = -dy / len;
        let ny = dx / len;

        // Vecteur allant du centre du polygone vers le milieu du segment
        const vecToMidX = midX - centerX;
        const vecToMidY = midY - centerY;

        // Produit scalaire pour vérifier si notre perpendiculaire pointe vers l'extérieur
        const dotProduct = (nx * vecToMidX) + (ny * vecToMidY);

        // Si c'est négatif, la courbe pointe vers l'intérieur. On l'inverse !
        if (dotProduct < 0) {
          nx = -nx;
          ny = -ny;
        }

        // Point de contrôle poussé vers l'extérieur
        const cpX = midX + nx * curveIntensity;
        const cpY = midY + ny * curveIntensity;

        d += ` Q ${cpX} ${cpY}, ${x2} ${y2}`;
      }
    }

    return d;
  };

  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.title}>Jeu de Faritany</Text>
      
      <View style={styles.scoreContainer}>
        <View style={[styles.scoreBox, { borderColor: 'blue', borderBottomWidth: currentPlayer === 1 ? 6 : 2 }]}>
          <Text style={styles.scoreText}>BLEU</Text>
          <Text style={styles.scoreValue}>{scoreBlue}</Text>
        </View>
        <View style={[styles.scoreBox, { borderColor: 'red', borderBottomWidth: currentPlayer === 2 ? 6 : 2 }]}>
          <Text style={styles.scoreText}>ROUGE</Text>
          <Text style={styles.scoreValue}>{scoreRed}</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContainer} maximumZoomScale={2} minimumZoomScale={1}>
        {/* MODIFICATION : Ajout d'un ScrollView Horizontal pour gérer l'extension vers la droite */}
        <ScrollView horizontal contentContainerStyle={{ flexGrow: 1, paddingRight: 20, paddingBottom: 20 }}>
          <View style={[styles.boardContainer, { width: (gridSize - 1) * cellSize, height: (gridSize - 1) * cellSize }]}>
            {[...Array(gridSize)].map((_, i) => (
              <React.Fragment key={i}>
                <View style={[styles.gridLineH, { top: i * cellSize, width: (gridSize - 1) * cellSize }]} />
                <View style={[styles.gridLineV, { left: i * cellSize, height: (gridSize - 1) * cellSize }]} />
              </React.Fragment>
            ))}

            {/* --- PLACEZ LE CODE 1 ICI --- */}
            <Svg style={[StyleSheet.absoluteFill, { zIndex: 5 }]}>
              {capturedLines.map((cycleData, index) => (
                <Path
                  key={index}
                  d={generateArcPath(cycleData.points, cellSize)} 
                  fill={cycleData.color === 'blue' ? 'rgba(49, 130, 206, 0.2)' : 'rgba(229, 62, 62, 0.2)'}
                  stroke={cycleData.color === 'blue' ? '#3182CE' : '#E53E3E'}
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              ))}
            </Svg>
            {/* ---------------------------- */}

            {grid.map((row, r) => row.map((cell, c) => (
              <TouchableOpacity 
                key={`${r}-${c}`} 
                style={[styles.dotTouch, { width: cellSize, height: cellSize, left: c * cellSize - (cellSize/2), top: r * cellSize - (cellSize/2) }]} 
                onPress={() => handlePress(r, c)}
              >
                <View style={[
                  styles.dot, 
                  cell === 1 && styles.blueDot, 
                  cell === 2 && styles.redDot, 
                  (cell === 'capturedByBlue' || cell === 'capturedByRed') && styles.capturedDot
                ]} />
              </TouchableOpacity>
            )))}
          </View>
        </ScrollView>
      </ScrollView>

      <TouchableOpacity style={styles.resetButton} onPress={resetGame}>
        <Text style={styles.resetText}>RECOMMENCER</Text>
      </TouchableOpacity>

      {/* Fenêtre Pop-up de fin de partie */}
      {winner && (
        <View style={styles.overlay}>
          <View style={styles.popup}>
            <Text style={styles.popupTitle}>PARTIE TERMINÉE</Text>
            <Text style={[styles.winnerText, { color: winner === 'BLEU' ? 'blue' : 'red' }]}>
              Le joueur {winner} gagne !
            </Text>
            <Text style={styles.finalScore}>
              Score : {scoreBlue} - {scoreRed}
            </Text>
            <TouchableOpacity style={styles.popupResetButton} onPress={resetGame}>
              <Text style={styles.resetText}>REJOUER</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    backgroundColor: '#F5F7FA', // Fond plus doux que le blanc pur
    alignItems: 'center' 
  },
  scrollContainer: { 
    padding: 20 
  },
  title: { 
    fontSize: 28, 
    fontWeight: '800', 
    marginTop: 100, 
    color: '#2D3748', // Gris foncé moderne
    letterSpacing: 0.5 
  },
  scoreContainer: { 
    flexDirection: 'row', 
    marginTop: 20, 
    width: '90%', 
    justifyContent: 'space-between',
    marginBottom: 10
  },
  scoreBox: { 
    borderWidth: 0, // On remplace la bordure complète par une ombre
    paddingVertical: 15,
    paddingHorizontal: 10,
    borderRadius: 16, 
    alignItems: 'center', 
    width: '45%', 
    backgroundColor: '#fff',
    // Ombres pour effet de carte (iOS & Android)
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 5,
  },
  scoreText: { 
    fontSize: 12, 
    fontWeight: '700', 
    color: '#718096', 
    marginBottom: 4,
    letterSpacing: 1
  },
  scoreValue: { 
    fontSize: 32, 
    fontWeight: '800',
    color: '#2D3748'
  },
  boardContainer: { 
    position: 'relative',
    marginLeft: 9.5, 
    marginTop: 15, 
    marginBottom: 15,
    // Un léger fond pour délimiter la zone de jeu scrollable
    backgroundColor: 'rgba(255,255,255,0.5)', 
    borderRadius: 8
  },
  gridLineH: { 
    position: 'absolute', 
    height: 1, 
    backgroundColor: '#CBD5E0', // Lignes un peu plus visibles
    zIndex: 1 
  },
  gridLineV: { 
    position: 'absolute', 
    width: 1, 
    backgroundColor: '#CBD5E0', 
    zIndex: 1 
  },
  dotTouch: { 
    position: 'absolute', 
    justifyContent: 'center', 
    alignItems: 'center', 
    zIndex: 10 
  },
  dot: { 
    width: 8, // Point vide légèrement plus grand
    height: 8, 
    borderRadius: 4, 
    backgroundColor: '#E2E8F0', // Gris très clair pour les vides
    borderWidth: 1,
    borderColor: '#CBD5E0'
  },
  blueDot: { 
    backgroundColor: '#3182CE', // Bleu plus vibrant
    width: 16, 
    height: 16, 
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#fff', // Anneau blanc pour faire ressortir le pion
    zIndex: 20,
    shadowColor: "#3182CE",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 3,
    elevation: 4
  },
  redDot: { 
    backgroundColor: '#E53E3E', // Rouge plus vibrant
    width: 16, 
    height: 16, 
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#fff',
    zIndex: 20,
    shadowColor: "#E53E3E",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 3,
    elevation: 4
  },
  capturedDot: { 
    backgroundColor: '#A0AEC0', 
    width: 10, 
    height: 10, 
    borderRadius: 5, 
    opacity: 0.6 
  },
  resetButton: { 
    marginBottom: 40, 
    backgroundColor: '#2D3748', 
    paddingVertical: 15, 
    paddingHorizontal: 50, 
    borderRadius: 30,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 5,
    elevation: 6
  },
  resetText: { 
    color: 'white', 
    fontWeight: '700', 
    fontSize: 16,
    letterSpacing: 1 
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(23, 25, 35, 0.85)', // Fond sombre semi-transparent plus élégant
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 100,
  },
  popup: {
    backgroundColor: 'white',
    padding: 30,
    borderRadius: 24,
    alignItems: 'center',
    width: '85%',
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 10,
  },
  popupTitle: { 
    fontSize: 22, 
    fontWeight: '800', 
    color: '#2D3748',
    marginBottom: 5,
    textTransform: 'uppercase'
  },
  winnerText: { 
    fontSize: 26, 
    fontWeight: 'bold', 
    marginVertical: 15,
    textAlign: 'center'
  },
  finalScore: { 
    fontSize: 20, 
    color: '#718096', 
    marginBottom: 25,
    fontWeight: '500' 
  },
  popupResetButton: {
    backgroundColor: '#3182CE', // Bouton bleu pour l'action principale
    paddingVertical: 14,
    paddingHorizontal: 40,
    borderRadius: 25,
    shadowColor: "#3182CE",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 5
  },
});