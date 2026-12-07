import { Injectable } from '@angular/core';
import { Terminal } from '../model/terminal';
import { Observable } from 'rxjs';
import { HttpClient, HttpParams } from '@angular/common/http';
import { TerminalObject } from '../model/terminalObject';
import { TerminalObj } from '../model/terminalObj';
import { TerminalWithName } from '../model/terminalWithName';

export interface TerminalFilters {
  terminalId?: string;
}

@Injectable({
  providedIn: 'root'
})

export class TerminalService {
    private baseUrl: string = '/atm/database/api/terminals';
    constructor(private http: HttpClient) {}

  private buildParams(filters?: TerminalFilters): HttpParams {
    let params = new HttpParams();
    const terminalId = filters?.terminalId?.trim();
    if (terminalId) params = params.set('terminalId', terminalId);
    return params;
  }

  /*getAllTerminals(filters?: TerminalFilters): Observable<Terminal[]> {
    //return this.http.get<Terminal[]>(this.baseUrl);
    return this.http.get<Terminal[]>(this.baseUrl, {
          params: this.buildParams(filters),
        });
  }*/

  getAllTerminalWithNames(filters?: TerminalFilters): Observable<TerminalWithName[]> {
    //return this.http.get<TerminalWithName[]>(this.baseUrl);
    return this.http.get<TerminalWithName[]>(this.baseUrl, {
          params: this.buildParams(filters),
        });    
  }

  getAllTerminalsWithNames(terminalId?: string): Observable<TerminalWithName[]> {
    let params = new HttpParams();
    const term = terminalId?.trim();
    if (term) params = params.set('terminalId', term);
    return this.http.get<TerminalWithName[]>(this.baseUrl, { params });
  }

  insertTerminal(terminalObj: TerminalObj):
   Observable<any> {
    return this.http.post<any>(`${this.baseUrl}`, terminalObj);
  }

  updateTerminal(terminal: TerminalWithName): Observable<any> {
      return this.http.put<TerminalWithName>(this.baseUrl, terminal);
  }
}


