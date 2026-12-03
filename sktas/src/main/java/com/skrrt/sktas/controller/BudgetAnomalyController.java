package com.skrrt.sktas.controller;

import com.skrrt.sktas.dto.BudgetAnomalyResponse;
import com.skrrt.sktas.service.BudgetAnomalyService;

import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/anomalies")
public class BudgetAnomalyController {

    private final BudgetAnomalyService anomalyService;

    public BudgetAnomalyController(
            BudgetAnomalyService anomalyService) {

        this.anomalyService = anomalyService;
    }

    @GetMapping
    public List<BudgetAnomalyResponse> getAnomalies() {

        return anomalyService.detectAnomalies();
    }
}
