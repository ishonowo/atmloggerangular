import { Component, OnInit } from '@angular/core';
import {
  FormBuilder,
  FormGroup,
  FormControl,
  Validators,
} from '@angular/forms';
import { AtmService } from '../shared/atm.service';
import { IssueLogged } from '../model/issuelogged';
import { AtmIssue } from '../model/atmissue';
import { AtmFault } from '../model/atmfault';
import { Router } from '@angular/router';
import { AuthService } from '../shared/auth.service';
import { AtmFaultService } from '../shared/atm-fault.service';

import { OnDestroy } from '@angular/core';
import {
  catchError,
  debounceTime,
  distinctUntilChanged,
  filter,
  map,
  of,
  startWith,
  Subject,
  switchMap,
  takeUntil,
  tap,
} from 'rxjs';
import { TerminalService } from '../shared/terminal.service';
import { TerminalWithName } from '../model/terminalWithName';

import { LdapUser } from '../model/ldapUser';
import { LdapUserService } from '../shared/ldap-user.service';

@Component({
  selector: 'app-issue-logged',
  templateUrl: './issue-logged.component.html',
  styleUrls: ['./issue-logged.component.css'],
})
export class IssueLoggedComponent implements OnInit, OnDestroy {
  atmIssues!: AtmIssue[];
  protected isClicked: boolean = false;
  protected sName: string | undefined;

  // Full fault list pulled from the atm_faultes table via the backend
  protected atmFaults: AtmFault[] = [];
  protected faultsLoading: boolean = true;
  protected faultsError: string | null = null;

  // Every fault currently toggled on (multi-select, not just one)
  protected selectedFaults: AtmFault[] = [];

  // The free-text entered for "Others" - only meaningful/sent when Others
  // is one of the selected faults (or the only one selected).
  protected otherFaultText: string = '';

  // True whenever "Others" is among the currently selected faults
  protected get isOthersSelected(): boolean {
    return this.selectedFaults.some((f) => f.natureOfFault === 'Others');
  }

  protected terminals: TerminalWithName[] = [];
  protected terminalsLoading: boolean = false;
  private destroy$ = new Subject<void>();

  protected contactResults: LdapUser[] = [];
  protected contactsLoading: boolean = false;
  protected contactsError: string | null = null;
  protected showContactList: boolean = false;
  protected selectedContact: LdapUser | null = null;

  // The terminal row that matches exactly what is typed in the box (or undefined)
  protected get selectedTerminal(): TerminalWithName | undefined {
    return this.terminals.find(
      (t) => t.terminalId === this.terminalIdControl.value?.trim(),
    );
  }

  issueForm!: FormGroup;

  // Getter methods for form controls to simplify template syntax
  get terminalIdControl() {
    return this.issueForm.get('terminalId') as FormControl;
  }
  get contactControl() {
    return this.issueForm.get('contact') as FormControl;
  }
  /*get branchLoggerControl() {
    return this.issueForm.get('branchLogger') as FormControl;
  }
  get loggerEmailControl() {
    return this.issueForm.get('loggerEmail') as FormControl;
  }*/
  get loggerPhoneNoControl() {
    return this.issueForm.get('loggerPhoneNo') as FormControl;
  }
  get otherDescControl() {
    return this.issueForm.get('otherDesc') as FormControl;
  }

  constructor(
    private faultService: AtmFaultService,
    private atmService: AtmService,
    private ldapUserService: LdapUserService, // <-- new
    private router: Router,
    protected authService: AuthService,
    private fb: FormBuilder,
    private terminalService: TerminalService,
  ) {}

  ngOnInit() {
    this.loadAtmFaults();
    this.initializeForm();
    this.watchTerminalSearch();
    //this.loadContacts(); // <-- new
    this.watchContactSearch(); // <-- new
    this.sName = this.authService.getEmail() ?? undefined;
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private watchTerminalSearch(): void {
    this.terminalIdControl.valueChanges
      .pipe(
        startWith(this.terminalIdControl.value),
        map((v) => (v ?? '').trim()),
        debounceTime(300),
        distinctUntilChanged(),
        tap(() => (this.terminalsLoading = true)),
        switchMap((term) =>
          this.terminalService.getAllTerminalsWithNames(term).pipe(
            catchError((err) => {
              console.error('Could not load terminals', err);
              return of([] as TerminalWithName[]);
            }),
          ),
        ),
        takeUntil(this.destroy$),
      )
      .subscribe((list) => {
        this.terminals = list.slice(0, 50); // keep the dropdown short
        this.terminalsLoading = false;
      });
  }

  initializeForm() {
    this.issueForm = this.fb.group({
      terminalId: [
        '1070',
        [Validators.required, Validators.minLength(8), Validators.maxLength(8)],
      ],
      contact: ['', [Validators.required]], // <-- new
      branchLogger: ['', [Validators.required]],
      loggerEmail: [
        '@fidelitybank.ng',
        [Validators.required, Validators.email],
      ],
      loggerPhoneNo: [
        '',
        [
          Validators.required,
          Validators.pattern(/^\d{11}$/), // exactly 11 digits, nothing else
        ],
      ],
      // Only enabled/required when "Others" is among the selected faults
      otherDesc: [{ value: '', disabled: true }, [Validators.minLength(10)]],
    });
  }

  loadAtmFaults() {
    this.faultsLoading = true;
    this.faultService.getAllFaults().subscribe({
      next: (faults: AtmFault[]) => {
        this.atmFaults = faults;
        this.faultsLoading = false;
      },
      error: (err) => {
        this.faultsError =
          'Unable to load the list of faults. Please try again.';
        this.faultsLoading = false;
        console.error(err);
      },
    });
  }

  isFaultSelected(fault: AtmFault): boolean {
    return this.selectedFaults.some((f) => f.id === fault.id);
  }

  // Toggles a fault button on/off - lets the user pick several faults.
  // When "Others" becomes selected/deselected, the free-text box is
  // enabled/required or disabled/cleared accordingly.
  toggleFault(fault: AtmFault) {
    if (this.isFaultSelected(fault)) {
      this.selectedFaults = this.selectedFaults.filter(
        (f) => f.id !== fault.id,
      );
    } else {
      this.selectedFaults = [...this.selectedFaults, fault];
    }

    if (this.isOthersSelected) {
      this.otherDescControl.enable();
      this.otherDescControl.setValidators([
        Validators.required,
        Validators.minLength(10),
      ]);
    } else {
      this.otherDescControl.disable();
      this.otherDescControl.clearValidators();
      this.otherDescControl.setValue('');
      this.otherFaultText = '';
    }
    this.otherDescControl.updateValueAndValidity();
  }

  get canSubmit(): boolean {
    if (!this.selectedTerminal) return false;
    if (this.selectedFaults.length === 0) return false;
    if (this.isOthersSelected) return this.otherDescControl.valid;
    return true;
  }

  /*private loadContacts(): void {
    this.contactsLoading = true;
    this.ldapUserService.findContacts().subscribe({
      next: (users) => {
        this.contacts = users;
        this.contactsLoading = false;
      },
      error: (err) => {
        this.contactsError =
          'Unable to load the list of branch contacts. Please try again.';
        this.contactsLoading = false;
        console.error(err);
      },
    });
  }*/

  // When a contact is picked, copy their directory details into the form
  private watchContactSearch(): void {
    this.contactControl.valueChanges
      .pipe(
        map((v) => (v ?? '').trim()),
        tap((term) => {
          // Typing something different from the picked name cancels the pick
          if (this.selectedContact && term !== this.selectedContact.firstName) {
            this.clearSelectedContact();
          }
          // Too short to search: clear the suggestions
          if (term.length < 2) {
            this.contactResults = [];
            this.showContactList = false;
          }
        }),
        debounceTime(300),
        distinctUntilChanged(),
        filter(
          (term) =>
            term.length >= 2 && term !== this.selectedContact?.firstName,
        ),
        tap(() => {
          this.contactsLoading = true;
          this.contactsError = null;
        }),
        switchMap((term) =>
          this.ldapUserService.findContacts(term).pipe(
            catchError((err) => {
              console.error('Could not search contacts', err);
              this.contactsError =
                'Unable to search for contacts. Please try again.';
              return of([] as LdapUser[]);
            }),
          ),
        ),
        takeUntil(this.destroy$),
      )
      .subscribe((list) => {
        this.contactResults = list.slice(0, 10); // keep the list short
        this.contactsLoading = false;
        this.showContactList = this.contactResults.length > 0;
      });
  }

  // Called when a suggestion is clicked
  selectContact(u: LdapUser): void {
    this.selectedContact = u;
    // emitEvent:false stops the box from triggering another search
    this.contactControl.setValue(u.firstName, { emitEvent: false });
    this.issueForm.patchValue({
      branchLogger: `${u.firstName} ${u.lastName}`.trim(),
      loggerEmail: u.email,
      loggerPhoneNo: u.phone,
    });
    this.contactResults = [];
    this.showContactList = false;
  }

  private clearSelectedContact(): void {
    this.selectedContact = null;
    this.issueForm.patchValue({
      branchLogger: '',
      loggerEmail: '',
      loggerPhoneNo: '',
    });
  }

  async submitLoggedIssue() {
    if (this.issueForm.invalid || !this.canSubmit) {
      this.issueForm.markAllAsTouched();
      return;
    }

    this.isClicked = true;

    // Save the textbox value into its own variable, then only attach it to
    // the payload if "Others" was actually chosen. If Others was not
    // selected, otherFaultDesc is left out of the object entirely.
    this.otherFaultText = this.isOthersSelected
      ? this.otherDescControl.value
      : '';

    const issueLogged: IssueLogged = {
      userEmail: this.sName as string,
      terminalId: this.issueForm.value.terminalId,
      branchLogger: this.issueForm.value.branchLogger,
      loggerEmail: this.issueForm.value.loggerEmail,
      loggerPhoneNo: this.issueForm.value.loggerPhoneNo,
      atmFaultIds: this.selectedFaults.map((f) => f.id),
    };

    if (this.isOthersSelected) {
      issueLogged.otherFaultDesc = this.otherFaultText;
    }

    this.atmService.postIssueLogged(issueLogged).subscribe({
      next: async (data) => {
        this.atmIssues = data;
        this.atmService.atmIssues = data;
        await this.router.navigate(['email']);
      },
      error: (err) => {
        this.isClicked = false;
        alert('An error has occurred while logging the issue. ' + err);
        console.error(err);
      },
    });
  }
}
