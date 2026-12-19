package com.travelite.api;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class QuoteController {
    public record Destination(String id, String name, String country, String region, String image,
                              int daily, int flight, String description, List<String> activities) {}
    public record Trip(String origin, String destinationId, LocalDate departure, Integer days, Integer travelers) {}
    public record Quote(Trip trip, Destination destination, int transport, int stay, int total,
                        String currency, boolean estimated) {}
    private record Rate(int daily, int flight) {}
    private final List<Destination> catalogue;
    private final JdbcTemplate db;

    public QuoteController(ObjectMapper mapper, JdbcTemplate db) throws IOException {
        this.db = db;
        try (var stream = new ClassPathResource("catalog.json").getInputStream()) {
            catalogue = mapper.readValue(stream, new TypeReference<List<Destination>>() {});
        }
    }

    private Destination withRate(Destination d) {
        Rate rate = db.queryForObject("SELECT daily, flight FROM destination_rates WHERE id = ?",
            (rs, row) -> new Rate(rs.getInt("daily"), rs.getInt("flight")), d.id());
        if (rate == null) throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Rate not available");
        return new Destination(d.id(), d.name(), d.country(), d.region(), d.image(),
            rate.daily(), rate.flight(), d.description(), d.activities());
    }

    @GetMapping("/destinations")
    public List<Destination> destinations() {
        return catalogue.stream().map(this::withRate).toList();
    }

    @PostMapping("/quote")
    public Quote quote(@RequestBody Trip request) {
        if (request.origin() == null || request.origin().trim().length() < 2 || request.origin().trim().length() > 80)
            throw bad("Departure city must be 2–80 characters");
        if (request.departure() == null || request.departure().isBefore(LocalDate.now(ZoneOffset.UTC)))
            throw bad("Departure date must not be in the past");
        if (request.days() == null || request.days() < 1 || request.days() > 30) throw bad("Days must be 1–30");
        if (request.travelers() == null || request.travelers() < 1 || request.travelers() > 9) throw bad("Travelers must be 1–9");
        var destination = catalogue.stream().filter(d -> d.id().equals(request.destinationId())).findFirst()
            .map(this::withRate).orElseThrow(() -> bad("Unknown destination"));
        var trip = new Trip(request.origin().trim(), request.destinationId(), request.departure(), request.days(), request.travelers());
        int transport = Math.multiplyExact(destination.flight(), trip.travelers());
        int stay = Math.multiplyExact(destination.daily(), Math.multiplyExact(trip.days(), trip.travelers()));
        return new Quote(trip, destination, transport, stay, Math.addExact(transport, stay), "EUR", true);
    }

    @GetMapping("/health")
    public Map<String,String> health() {
        db.queryForObject("SELECT 1", Integer.class);
        return Map.of("status", "ok");
    }
    private static ResponseStatusException bad(String reason) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, reason);
    }
}
