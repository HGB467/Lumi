package models

import "time"

type User struct {
	ID     uint   `gorm:"primaryKey" json:"id"`
	Name   string `json:"name"`
	Avatar string `json:"avatar"`
}

type Stream struct {
	ID        uint   `gorm:"primaryKey" json:"id"`
	Username  string `json:"username"`
	Avatar    string `json:"avatar"`
	IsActive  bool   `json:"isActive"`
	CreatedAt time.Time
}
