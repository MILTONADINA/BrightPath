//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'misc_guardian_verify_controller_send_otp200_response.g.dart';

/// MiscGuardianVerifyControllerSendOtp200Response
///
/// Properties:
/// * [success]
@BuiltValue()
abstract class MiscGuardianVerifyControllerSendOtp200Response
    implements
        Built<
          MiscGuardianVerifyControllerSendOtp200Response,
          MiscGuardianVerifyControllerSendOtp200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool? get success;

  MiscGuardianVerifyControllerSendOtp200Response._();

  factory MiscGuardianVerifyControllerSendOtp200Response([
    void updates(MiscGuardianVerifyControllerSendOtp200ResponseBuilder b),
  ]) = _$MiscGuardianVerifyControllerSendOtp200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    MiscGuardianVerifyControllerSendOtp200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<MiscGuardianVerifyControllerSendOtp200Response>
  get serializer =>
      _$MiscGuardianVerifyControllerSendOtp200ResponseSerializer();
}

class _$MiscGuardianVerifyControllerSendOtp200ResponseSerializer
    implements
        PrimitiveSerializer<MiscGuardianVerifyControllerSendOtp200Response> {
  @override
  final Iterable<Type> types = const [
    MiscGuardianVerifyControllerSendOtp200Response,
    _$MiscGuardianVerifyControllerSendOtp200Response,
  ];

  @override
  final String wireName = r'MiscGuardianVerifyControllerSendOtp200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    MiscGuardianVerifyControllerSendOtp200Response object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.success != null) {
      yield r'success';
      yield serializers.serialize(
        object.success,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    MiscGuardianVerifyControllerSendOtp200Response object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required MiscGuardianVerifyControllerSendOtp200ResponseBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'success':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.success = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  MiscGuardianVerifyControllerSendOtp200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = MiscGuardianVerifyControllerSendOtp200ResponseBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}
