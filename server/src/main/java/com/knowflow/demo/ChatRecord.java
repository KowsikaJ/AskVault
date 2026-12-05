package com.knowflow.demo;

import java.time.Instant;
import java.util.List;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

@Document("chats")
public record ChatRecord(@Id String id, String email, String question, String answer,
                         List<Source> sources, Instant createdAt, long millis, String feedback) {

    public record Source(String source, int page, String text) {
    }
}
