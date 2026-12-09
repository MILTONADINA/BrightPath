//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/tertiary_attendance_biometric_denied_details_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_attendance_biometric_denied_dto.g.dart';

/// TertiaryAttendanceBiometricDeniedDto
///
/// Properties:
/// * [code]
/// * [message]
/// * [details]
@BuiltValue()
abstract class TertiaryAttendanceBiometricDeniedDto
    implements
        Built<
          TertiaryAttendanceBiometricDeniedDto,
          TertiaryAttendanceBiometricDeniedDtoBuilder
        > {
  @BuiltValueField(wireName: r'code')
  String get code;

  @BuiltValueField(wireName: r'message')
  String get message;

  @BuiltValueField(wireName: r'details')
  TertiaryAttendanceBiometricDeniedDetailsDto get details;

  TertiaryAttendanceBiometricDeniedDto._();

  factory TertiaryAttendanceBiometricDeniedDto([
    void updates(TertiaryAttendanceBiometricDeniedDtoBuilder b),
  ]) = _$TertiaryAttendanceBiometricDeniedDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryAttendanceBiometricDeniedDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryAttendanceBiometricDeniedDto> get serializer =>
      _$TertiaryAttendanceBiometricDeniedDtoSerializer();
}

class _$TertiaryAttendanceBiometricDeniedDtoSerializer
    implements PrimitiveSerializer<TertiaryAttendanceBiometricDeniedDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryAttendanceBiometricDeniedDto,
    _$TertiaryAttendanceBiometricDeniedDto,
  ];

  @override
  final String wireName = r'TertiaryAttendanceBiometricDeniedDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryAttendanceBiometricDeniedDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'code';
    yield serializers.serialize(
      object.code,
      specifiedType: const FullType(String),
    );
    yield r'message';
    yield serializers.serialize(
      object.message,
      specifiedType: const FullType(String),
    );
    yield r'details';
    yield serializers.serialize(
      object.details,
      specifiedType: const FullType(
        TertiaryAttendanceBiometricDeniedDetailsDto,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryAttendanceBiometricDeniedDto object, {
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
    required TertiaryAttendanceBiometricDeniedDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.code = valueDes;
          break;
        case r'message':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.message = valueDes;
          break;
        case r'details':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryAttendanceBiometricDeniedDetailsDto,
                    ),
                  )
                  as TertiaryAttendanceBiometricDeniedDetailsDto;
          result.details.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryAttendanceBiometricDeniedDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryAttendanceBiometricDeniedDtoBuilder();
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
