package db

import (
	"log"
	"os"
	"time"
	"webtransport-stream-backend/models"

	"gorm.io/driver/postgres"
	"gorm.io/gorm"
)

var DB *gorm.DB

func InitDB() {
	dsn := os.Getenv("DATABASE_URL")
	if dsn == "" {
		dsn = "postgres://postgres:postgres@localhost:5432/postgres?sslmode=disable"
	}
	var err error
	for i := 0; i < 5; i++ {
		DB, err = gorm.Open(postgres.Open(dsn), &gorm.Config{})
		if err == nil {
			break
		}
		time.Sleep(2 * time.Second)
	}
	if err != nil {
		log.Fatalf("%v", err)
	}

	DB.AutoMigrate(&models.User{}, &models.Stream{})
	DB.Model(&models.Stream{}).Where("is_active = ?", true).Update("is_active", false)
}
