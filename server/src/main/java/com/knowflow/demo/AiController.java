package com.knowflow.demo;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.multipart.MultipartFile;

/** Forwards requests to the Python AI service and saves chat history. */
@RestController
@RequestMapping("/api")
public class AiController {

    public record Question(@NotBlank @Size(max = 1000) String question) {
    }

    public record Answer(String answer, List<ChatRecord.Source> sources) {
    }

    public record AskResponse(String id, String answer, List<ChatRecord.Source> sources) {
    }

    private final RestClient ai;
    private final ChatRepository chats;

    public AiController(ChatRepository chats, @Value("${ai.url:http://127.0.0.1:8000}") String url) {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(5));
        factory.setReadTimeout(Duration.ofMinutes(5));
        this.ai = RestClient.builder().baseUrl(url).requestFactory(factory).build();
        this.chats = chats;
    }

    @GetMapping("/documents")
    public ResponseEntity<String> documents() {
        return json(ai.get().uri("/api/documents").retrieve().body(String.class));
    }

    @PostMapping("/upload")
    public ResponseEntity<String> upload(@RequestParam("file") MultipartFile file) {
        MultiValueMap<String, Object> form = new LinkedMultiValueMap<>();
        form.add("file", file.getResource());
        return json(ai.post().uri("/api/upload").contentType(MediaType.MULTIPART_FORM_DATA)
                .body(form).retrieve().body(String.class));
    }

    @DeleteMapping("/documents/{name:.+}")
    public ResponseEntity<String> delete(@PathVariable("name") String name) {
        return json(ai.delete().uri("/api/documents/{name}", name).retrieve().body(String.class));
    }

    @PostMapping("/ask")
    public AskResponse ask(@Valid @RequestBody Question question, @AuthenticationPrincipal Jwt token) {
        long start = System.currentTimeMillis();
        Answer answer = ai.post().uri("/api/ask").contentType(MediaType.APPLICATION_JSON)
                .body(Map.of("question", question.question())).retrieve().body(Answer.class);
        ChatRecord saved = chats.save(new ChatRecord(null, token.getSubject(), question.question(), answer.answer(),
                answer.sources(), Instant.now(), System.currentTimeMillis() - start, null));
        return new AskResponse(saved.id(), saved.answer(), saved.sources());
    }

    @GetMapping("/history")
    public List<ChatRecord> history(@AuthenticationPrincipal Jwt token) {
        List<ChatRecord> recent = new java.util.ArrayList<>(
                chats.findTop50ByEmailOrderByCreatedAtDesc(token.getSubject()));
        java.util.Collections.reverse(recent);
        return recent;
    }

    @ExceptionHandler(RestClientResponseException.class)
    public ResponseEntity<String> aiError(RestClientResponseException e) {
        return ResponseEntity.status(e.getStatusCode()).contentType(MediaType.APPLICATION_JSON)
                .body(e.getResponseBodyAsString());
    }

    @ExceptionHandler(ResourceAccessException.class)
    public ResponseEntity<Map<String, String>> aiDown() {
        return ResponseEntity.status(503).body(Map.of("detail", "The AI service is not responding."));
    }

    private static ResponseEntity<String> json(String body) {
        return ResponseEntity.ok().contentType(MediaType.APPLICATION_JSON).body(body);
    }
}
