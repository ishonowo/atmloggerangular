import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { LdapUser } from '../model/ldapUser';


@Injectable({ providedIn: 'root' })
export class LdapUserService {
  private baseUrl = '/atm/database/api/ldap-users';

  constructor(private http: HttpClient) {}

  findContacts(q?: string): Observable<LdapUser[]> {
    let params = new HttpParams();
    const term = q?.trim();
    if (term) params = params.set('q', term);
    return this.http.get<LdapUser[]>(this.baseUrl, { params });
  }
}