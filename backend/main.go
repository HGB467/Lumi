package main

import (
	"webtransport-stream-backend/api"
	"webtransport-stream-backend/db"
	"webtransport-stream-backend/wt"
)

func main() {
	wt.GenerateCertificate()
	db.InitDB()
	api.StartHTTPServer()
	wt.StartServer()
}
