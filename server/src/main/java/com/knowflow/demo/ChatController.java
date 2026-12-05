package com.knowflow.demo;

import java.util.Map;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Pattern;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/** Users can only change their own chat history. */
@RestController
@RequestMapping("/api/history")
public class ChatController {

    public record FeedbackRequest(@Pattern(regexp = "UP|DOWN") String feedback) {
    }

    private final ChatRepository chats;

    public ChatController(ChatRepository chats) {
        this.chats = chats;
    }

    @DeleteMapping
    public Map<String, Long> clear(@AuthenticationPrincipal Jwt token) {
        return Map.of("deleted", chats.deleteByEmail(token.getSubject()));
    }

    @DeleteMapping("/{id}")
    public Map<String, String> delete(@PathVariable("id") String id, @AuthenticationPrincipal Jwt token) {
        chats.delete(owned(id, token));
        return Map.of("deleted", id);
    }

    @PutMapping("/{id}/feedback")
    public Map<String, String> feedback(@PathVariable("id") String id,
                                        @Valid @RequestBody FeedbackRequest request,
                                        @AuthenticationPrincipal Jwt token) {
        ChatRecord c = owned(id, token);
        chats.save(new ChatRecord(c.id(), c.email(), c.question(), c.answer(), c.sources(),
                c.createdAt(), c.millis(), request.feedback()));
        return Map.of("id", id);
    }

    private ChatRecord owned(String id, Jwt token) {
        return chats.findById(id)
                .filter(c -> c.email().equals(token.getSubject()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Chat not found"));
    }
}
