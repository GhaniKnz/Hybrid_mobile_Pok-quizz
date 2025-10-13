#import <Cordova/CDV.h>

@interface AdvancedVibrate : CDVPlugin
- (void)pattern:(CDVInvokedUrlCommand*)command;
@end

@implementation AdvancedVibrate
- (void)pattern:(CDVInvokedUrlCommand*)command {
    // Laisser vide / TODO: implémentation iOS si nécessaire
    CDVPluginResult* result = [CDVPluginResult resultWithStatus:CDVCommandStatus_OK];
    [self.commandDelegate sendPluginResult:result callbackId:command.callbackId];
}
@end
