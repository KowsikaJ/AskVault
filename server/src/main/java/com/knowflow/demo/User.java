package com.knowflow.demo;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

@Document("users")
public record User(@Id String email, String name, String passwordHash, String role) {
}
