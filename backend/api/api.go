package api

import (
	"encoding/json"
	"log"
	"net/http"

	"webtransport-stream-backend/db"
	"webtransport-stream-backend/models"
	"webtransport-stream-backend/wt"

	"github.com/gorilla/mux"
	"github.com/rs/cors"
)

func handleLogin(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Name   string `json:"name"`
		Avatar string `json:"avatar"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}

	var count int64
	db.DB.Model(&models.User{}).Where("name = ?", req.Name).Count(&count)
	
	if count > 0 {
		http.Error(w, "Username already taken", http.StatusConflict)
		return
	}

	user := models.User{Name: req.Name, Avatar: req.Avatar}
	db.DB.Create(&user)

	json.NewEncoder(w).Encode(user)
}

func handleGetStreams(w http.ResponseWriter, r *http.Request) {
	var streams []models.Stream
	db.DB.Where("is_active = ?", true).Find(&streams)
	json.NewEncoder(w).Encode(streams)
}

func handleGetHash(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string][]byte{"hash": wt.SpkiHash})
}

func handleCheckName(w http.ResponseWriter, r *http.Request) {
	name := r.URL.Query().Get("name")
	if name == "" {
		json.NewEncoder(w).Encode(map[string]bool{"available": false})
		return
	}
	var count int64
	db.DB.Model(&models.User{}).Where("name = ?", name).Count(&count)
	json.NewEncoder(w).Encode(map[string]bool{"available": count == 0})
}

func StartHTTPServer() {
	r := mux.NewRouter()
	r.HandleFunc("/login", handleLogin).Methods("POST", "OPTIONS")
	r.HandleFunc("/streams", handleGetStreams).Methods("GET", "OPTIONS")
	r.HandleFunc("/hash", handleGetHash).Methods("GET", "OPTIONS")
	r.HandleFunc("/check-name", handleCheckName).Methods("GET", "OPTIONS")

	c := cors.New(cors.Options{
		AllowedOrigins: []string{"*"},
		AllowedMethods: []string{"GET", "POST", "OPTIONS"},
	})

	srv := &http.Server{
		Handler: c.Handler(r),
		Addr:    ":8080",
	}

	go func() {
		if err := srv.ListenAndServe(); err != nil {
			log.Fatalf("%v", err)
		}
	}()
}
