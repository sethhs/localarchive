!macro customInstallMode
  StrCpy $isForceCurrentInstall "1"
!macroend

!ifndef BUILD_UNINSTALLER
Var laUpdate
!endif

!macro customWelcomePage
  !insertmacro laMaint
  !define MUI_PAGE_CUSTOMFUNCTION_PRE laSkipOnUpdate
  !define MUI_WELCOMEPAGE_TITLE "Welcome to LocalArchive"
  !define MUI_WELCOMEPAGE_TEXT "This will install LocalArchive on your computer.$\r$\n$\r$\nIf LocalArchive is open, close it before you continue.$\r$\n$\r$\nClick Next to continue."
  !insertmacro MUI_PAGE_WELCOME
  Page custom laMaintPage laMaintLeave
!macroend

!macro laMaint
!include nsDialogs.nsh
Var laUninst
Var laRepair
Function laSkipOnUpdate
  StrCmp $laUpdate 1 0 +2
    Abort
FunctionEnd
Function laMaintPage
  Call laSkipOnUpdate
  ReadRegStr $laUninst HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${UNINSTALL_APP_KEY}" UninstallString
  StrCmp $laUninst "" 0 +2
    Abort
  !insertmacro MUI_HEADER_TEXT "LocalArchive is already installed" "Choose what to do."
  nsDialogs::Create 1018
  Pop $0
  ${NSD_CreateRadioButton} 0 10u 100% 12u "&Repair"
  Pop $laRepair
  ${NSD_Check} $laRepair
  ${NSD_CreateLabel} 12u 24u 95% 20u "Reinstall the app's files. Your library, playlists, downloads and settings stay as they are."
  Pop $0
  ${NSD_CreateRadioButton} 0 54u 100% 12u "&Uninstall"
  Pop $0
  ${NSD_CreateLabel} 12u 68u 95% 20u "Remove LocalArchive from this computer."
  Pop $0
  nsDialogs::Show
FunctionEnd
Function laMaintLeave
  ${NSD_GetState} $laRepair $0
  ${if} $0 != ${BST_CHECKED}
    Exec $laUninst
    Quit
  ${endIf}
FunctionEnd
!macroend

!include WordFunc.nsh
!define /date LA_BUILD "%Y%m%d.1%H%M%S"
!macro customInstall
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${UNINSTALL_APP_KEY}" LaBuild "${LA_BUILD}"
  StrCmp $laUpdate 1 0 +2
    SetAutoClose true
!macroend

!macro customPageAfterChangeDir
  !define MUI_PAGE_CUSTOMFUNCTION_SHOW laInstShow
  Function laInstShow
    ${If} $laUpdate == 1
      BringToFront
      !insertmacro MUI_HEADER_TEXT "Updating LocalArchive" "Please wait. The app will open when it's done."
    ${EndIf}
  FunctionEnd
!macroend

!macro customFinishPage
  Function StartApp
    ${if} ${isUpdated}
      StrCpy $1 "--updated"
    ${else}
      StrCpy $1 ""
    ${endif}
    ${StdUtils.ExecShellAsUser} $0 "$launchLink" "open" "$1"
  FunctionEnd
  Function laFinishPre
    ${If} $laUpdate == 1
      Call StartApp
      Abort
    ${EndIf}
  FunctionEnd
  !define MUI_PAGE_CUSTOMFUNCTION_PRE laFinishPre
  !define MUI_FINISHPAGE_RUN
  !define MUI_FINISHPAGE_RUN_FUNCTION "StartApp"
  !insertmacro MUI_PAGE_FINISH
!macroend
!macro customInit
  ${IfNot} ${Silent}
    ReadRegStr $0 HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${UNINSTALL_APP_KEY}" DisplayVersion
    ${If} $0 != ""
      ${VersionCompare} "${VERSION}" $0 $1
      ${If} $1 == 0
        ReadRegStr $2 HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${UNINSTALL_APP_KEY}" LaBuild
        StrCpy $1 1
        ${If} $2 != ""
          ${VersionCompare} "${LA_BUILD}" $2 $1
        ${EndIf}
      ${EndIf}
      ${If} $1 == 1
        ${IfNot} ${isUpdated}
          System::Call 'user32::AllowSetForegroundWindow(i -1)'
          Exec '"$EXEPATH" --updated'
          Quit
        ${EndIf}
        StrCpy $laUpdate 1
      ${EndIf}
    ${EndIf}
  ${EndIf}
!macroend
