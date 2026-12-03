import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { BranchObj } from '../model/branchObj';
import { BranchWithName } from '../model/branchWithName';
//import { BranchObject } from '../model/branchObject';

export interface BranchFilters {
  solId?: string;
  branchName?: string; 
  branchAddress?: string; 
  area?: string; 
  state?: string; 
}

@Injectable({
  providedIn: 'root',
})
export class BranchService {
  private baseUrl: string = '/atm/database/api/branches';

  constructor(private http: HttpClient) {}

  private buildParams(filters?: BranchFilters): HttpParams {
    let params = new HttpParams();
    const solId = filters?.solId?.trim();
    const branchName = filters?.branchName?.trim();
    const branchAddress = filters?.branchAddress?.trim();
    const area = filters?.area?.trim();
    const state = filters?.state?.trim();

    if (solId) params = params.set('solId', solId);
    if (branchName)  params = params.set('branchName', branchName);
    if (branchAddress)  params = params.set('branchAddress', branchAddress);
    if (area)  params = params.set('area', area);
    if (state)  params = params.set('state', state);
    return params;
  }


  findAllBranchesWithNames(filters?: BranchFilters): Observable<BranchWithName[]>{
    return this.http.get<BranchWithName[]>(this.baseUrl,{
      params: this.buildParams(filters),
    });
  }

  getAllNames() {
    return this.http.get<BranchWithName[]>(this.baseUrl);
  }

  insertBranch(branchObj: BranchObj): Observable<any> {
    return this.http.post<any>(this.baseUrl, branchObj);
  }

  updateBranch(branch: BranchWithName): Observable<any> {
        return this.http.put<BranchWithName>(this.baseUrl, branch);
  }


  
}
