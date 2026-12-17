package pe.com.promantenimineto.restcontroller;

import java.util.Map;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import pe.com.promantenimineto.service.DashboardAdminService;

@RestController
@CrossOrigin
@RequestMapping("/api/dashboard-admin")
public class DashboardAdminRestController {

    @Autowired
    private DashboardAdminService servicio;

    @GetMapping
    public Map<String, Object> obtenerDashboard(
            @RequestParam(defaultValue = "mes") String periodo) {

        return servicio.obtenerDashboard(periodo);
    }
}
