package wt

import (
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/sha256"
	"crypto/tls"
	"crypto/x509"
	"crypto/x509/pkix"
	"io"
	"log"
	"math/big"
	"net/http"
	"strings"
	"sync"
	"time"

	"webtransport-stream-backend/db"
	"webtransport-stream-backend/models"

	"github.com/quic-go/quic-go"
	"github.com/quic-go/quic-go/http3"
	"github.com/quic-go/webtransport-go"
)

type ActiveStream struct {
	sync.RWMutex
	broadcaster *webtransport.Session
	viewers     map[*webtransport.Session]chan []byte
	config      []byte
	audioConfig []byte
	keyframe    []byte
	deltas      [][]byte
}

var (
	activeStreamsMutex sync.RWMutex
	activeStreams      = make(map[string]*ActiveStream)
	tlsConfig          *tls.Config
	SpkiHash           []byte
)

func getOrCreateStream(username string) *ActiveStream {
	activeStreamsMutex.Lock()
	defer activeStreamsMutex.Unlock()
	if s, ok := activeStreams[username]; ok {
		return s
	}
	s := &ActiveStream{
		viewers: make(map[*webtransport.Session]chan []byte),
	}
	activeStreams[username] = s
	return s
}

func GenerateCertificate() {
	priv, err := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	if err != nil {
		log.Fatalf("%v", err)
	}

	notBefore := time.Now()
	notAfter := notBefore.Add(10 * 24 * time.Hour)

	serialNumberLimit := new(big.Int).Lsh(new(big.Int).SetInt64(1), 128)
	serialNumber, err := rand.Int(rand.Reader, serialNumberLimit)
	if err != nil {
		log.Fatalf("%v", err)
	}

	template := x509.Certificate{
		SerialNumber: serialNumber,
		Subject: pkix.Name{
			Organization: []string{"WebTransport Stream App"},
		},
		NotBefore:             notBefore,
		NotAfter:              notAfter,
		KeyUsage:              x509.KeyUsageDigitalSignature,
		ExtKeyUsage:           []x509.ExtKeyUsage{x509.ExtKeyUsageServerAuth},
		BasicConstraintsValid: true,
	}

	derBytes, err := x509.CreateCertificate(rand.Reader, &template, &template, &priv.PublicKey, priv)
	if err != nil {
		log.Fatalf("%v", err)
	}

	cert := tls.Certificate{
		Certificate: [][]byte{derBytes},
		PrivateKey:  priv,
	}

	tlsConfig = &tls.Config{
		Certificates: []tls.Certificate{cert},
		NextProtos:   []string{"h3"},
	}

	// The WebTransport API requires the SHA-256 hash of the entire DER-encoded X.509 certificate.
	hash := sha256.Sum256(derBytes)
	SpkiHash = hash[:]
}

func StartServer() {
	h3Server := &http3.Server{
		Addr:      ":4433",
		TLSConfig: http3.ConfigureTLSConfig(tlsConfig),
		QUICConfig: &quic.Config{
			MaxIdleTimeout: 30 * time.Second,
			KeepAlivePeriod: 10 * time.Second,
			EnableDatagrams: true,
		},
	}
	
	webtransport.ConfigureHTTP3Server(h3Server)
	mux := http.NewServeMux()
	h3Server.Handler = mux

	wtServer := &webtransport.Server{
		H3: h3Server,
		CheckOrigin: func(r *http.Request) bool {
			return true
		},
	}

	mux.HandleFunc("/wt", func(w http.ResponseWriter, r *http.Request) {
		session, err := wtServer.Upgrade(w, r)
		if err != nil {
			return
		}

		role := r.URL.Query().Get("role")
		username := r.URL.Query().Get("username")

		if username == "" || role == "" {
			session.CloseWithError(400, "")
			return
		}

		if role == "broadcaster" {
			handleBroadcaster(session, username)
		} else if role == "viewer" {
			handleViewer(session, username)
		}
	})

	if err := wtServer.ListenAndServe(); err != nil {
		log.Fatalf("%v", err)
	}
}

func handleBroadcaster(session *webtransport.Session, username string) {
	streamObj := getOrCreateStream(username)
	streamObj.Lock()
	streamObj.broadcaster = session
	streamObj.Unlock()

	var s models.Stream
	db.DB.Where("username = ?", username).FirstOrCreate(&s, models.Stream{
		Username: username, 
		Avatar: "https://api.dicebear.com/9.x/pixel-art/svg?seed=" + username,
	})
	db.DB.Model(&s).Update("is_active", true)

	defer func() {
		streamObj.Lock()
		streamObj.broadcaster = nil
		
		// Gracefully disconnect all viewers
		for viewerSession := range streamObj.viewers {
			viewerSession.CloseWithError(0, "Broadcaster ended the stream")
		}
		streamObj.viewers = make(map[*webtransport.Session]chan []byte) // clear map
		
		// Reset GoP cache to avoid serving old data if they restart
		streamObj.config = nil
		streamObj.audioConfig = nil
		streamObj.keyframe = nil
		streamObj.deltas = nil
		
		streamObj.Unlock()
		
		db.DB.Model(&models.Stream{}).Where("username = ?", username).Update("is_active", false)
		session.CloseWithError(0, "")
	}()

	uniStream, err := session.AcceptUniStream(session.Context())
	if err != nil {
		return
	}

	for {
		header := make([]byte, 13)
		_, err := io.ReadFull(uniStream, header)
		if err != nil {
			if err != io.EOF && err.Error() != "session closed" && !strings.Contains(err.Error(), "stream closed") && err.Error() != "" {
				log.Printf("Broadcaster stream read error: %v", err)
			}
			break
		}
		
		chunkType := header[0]
		length := uint32(header[1])<<24 | uint32(header[2])<<16 | uint32(header[3])<<8 | uint32(header[4])

		if length > 65536*20 { // Allow up to 1.3MB chunks to be safe
			log.Printf("Chunk too large: %d", length)
			break
		}

		chunk := make([]byte, length)
		_, err = io.ReadFull(uniStream, chunk)
		if err != nil {
			break
		}

		if chunkType == 0 {
			streamObj.Lock()
			streamObj.config = append(header, chunk...)
			streamObj.Unlock()
		} else if chunkType == 1 {
			fullBuf := append(header, chunk...)
			streamObj.Lock()
			streamObj.keyframe = fullBuf
			streamObj.deltas = nil // Reset GoP
			streamObj.Unlock()
		} else if chunkType == 2 {
			fullBuf := append(header, chunk...)
			streamObj.Lock()
			streamObj.deltas = append(streamObj.deltas, fullBuf)
			streamObj.Unlock()
		} else if chunkType == 3 {
			streamObj.Lock()
			streamObj.audioConfig = append(header, chunk...)
			streamObj.Unlock()
		}

		fullChunk := append(header, chunk...)

		streamObj.RLock()
		for _, ch := range streamObj.viewers {
			select {
			case ch <- fullChunk:
			default:
			}
		}
		streamObj.RUnlock()
	}
}

func handleViewer(session *webtransport.Session, username string) {
	streamObj := getOrCreateStream(username)

	ch := make(chan []byte, 100)
	streamObj.Lock()
	streamObj.viewers[session] = ch
	streamObj.Unlock() // IMPORTANT: Release lock before blocking network call

	uniStream, err := session.OpenUniStreamSync(session.Context())
	if err != nil {
		streamObj.Lock()
		delete(streamObj.viewers, session)
		streamObj.Unlock()
		return
	}

	streamObj.RLock()
	if streamObj.config != nil {
		uniStream.Write(streamObj.config)
	}
	if streamObj.audioConfig != nil {
		uniStream.Write(streamObj.audioConfig)
	}
	if streamObj.keyframe != nil {
		uniStream.Write(streamObj.keyframe)
		for _, delta := range streamObj.deltas {
			uniStream.Write(delta)
		}
	}
	streamObj.RUnlock()

	defer func() {
		streamObj.Lock()
		delete(streamObj.viewers, session)
		streamObj.Unlock()
		session.CloseWithError(0, "")
	}()

	for {
		select {
		case <-session.Context().Done():
			return
		case chunk := <-ch:
			_, err := uniStream.Write(chunk)
			if err != nil {
				return
			}
		}
	}
}
