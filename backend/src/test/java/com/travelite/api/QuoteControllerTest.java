package com.travelite.api;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.annotation.DirtiesContext;
import java.time.LocalDate;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {
    "spring.datasource.url=jdbc:h2:mem:travelite;MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
    "spring.datasource.username=sa", "spring.datasource.password="
})
@AutoConfigureMockMvc
class QuoteControllerTest {
    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate db;
    private String payload(String city, int days, int travelers) {
        return """
            {"origin":"Berlin","destinationId":"%s","departure":"%s","days":%d,"travelers":%d}
            """.formatted(city, LocalDate.now().plusDays(2),days,travelers);
    }
    @Test void catalogAndHealth() throws Exception {
        mvc.perform(get("/api/health")).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("ok"));
        mvc.perform(get("/api/destinations")).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(6));
    }
    @Test void quote() throws Exception {
        mvc.perform(post("/api/quote").contentType("application/json").content(payload("paris",5,2)))
            .andExpect(status().isOk()).andExpect(jsonPath("$.total").value(1420))
            .andExpect(jsonPath("$.estimated").value(true)).andExpect(jsonPath("$.currency").value("EUR"));
    }
    @Test void invalidDestination() throws Exception {
        mvc.perform(post("/api/quote").contentType("application/json").content(payload("invalid",5,2))).andExpect(status().isBadRequest());
    }
    @Test void rejectsInvalidCounts() throws Exception {
        mvc.perform(post("/api/quote").contentType("application/json").content(payload("paris",0,2))).andExpect(status().isBadRequest());
        mvc.perform(post("/api/quote").contentType("application/json").content(payload("paris",5,10))).andExpect(status().isBadRequest());
    }
    @Test @DirtiesContext void usesDatabaseRates() throws Exception {
        db.update("UPDATE destination_rates SET daily = 110 WHERE id = ?", "paris");
        try {
            mvc.perform(post("/api/quote").contentType("application/json").content(payload("paris",5,2)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.total").value(1470));
        } finally { db.update("UPDATE destination_rates SET daily = 105 WHERE id = ?", "paris"); }
    }
}
