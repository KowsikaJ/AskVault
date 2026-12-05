package com.knowflow.demo;

import java.util.List;

import org.springframework.data.mongodb.repository.MongoRepository;

public interface ChatRepository extends MongoRepository<ChatRecord, String> {
    List<ChatRecord> findTop50ByEmailOrderByCreatedAtDesc(String email);

    List<ChatRecord> findTop10ByOrderByCreatedAtDesc();

    long deleteByEmail(String email);
}
