package com.knowflow.demo;

import java.time.Duration;
import java.time.Instant;
import java.util.List;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

/** Admin-only statistics. Access is restricted in SecurityConfig. */
@RestController
@RequestMapping("/api/admin")
public class AdminController {

    public record UserSummary(String name, String email, String role) {
    }

    public record RecentQuestion(String email, String question, long millis, Instant createdAt) {
    }

    public record Stats(long users, Integer documents, long questions, long averageMillis,
                        long helpful, long notHelpful,
                        List<UserSummary> userList, List<RecentQuestion> recent) {
    }

    private final UserRepository users;
    private final ChatRepository chats;
    private final RestClient ai;

    public AdminController(UserRepository users, ChatRepository chats,
                           @Value("${ai.url:http://127.0.0.1:8000}") String url) {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(5));
        factory.setReadTimeout(Duration.ofSeconds(30));
        this.ai = RestClient.builder().baseUrl(url).requestFactory(factory).build();
        this.users = users;
        this.chats = chats;
    }

    @GetMapping("/stats")
    public Stats stats() {
        // Loading every record is fine for a small local project.
        List<ChatRecord> all = chats.findAll();
        long average = Math.round(all.stream().mapToLong(ChatRecord::millis).average().orElse(0));
        List<UserSummary> userList = users.findAll().stream()
                .map(u -> new UserSummary(u.name(), u.email(), u.role()))
                .toList();
        List<RecentQuestion> recent = chats.findTop10ByOrderByCreatedAtDesc().stream()
                .map(c -> new RecentQuestion(c.email(), c.question(), c.millis(), c.createdAt()))
                .toList();
        long helpful = all.stream().filter(c -> "UP".equals(c.feedback())).count();
        long notHelpful = all.stream().filter(c -> "DOWN".equals(c.feedback())).count();
        return new Stats(userList.size(), countDocuments(), all.size(), average, helpful, notHelpful,
                userList, recent);
    }

    /** Returns null when the AI service cannot be reached. */
    private Integer countDocuments() {
        try {
            String[] names = ai.get().uri("/api/documents").retrieve().body(String[].class);
            return names == null ? 0 : names.length;
        } catch (RestClientException e) {
            return null;
        }
    }
}
