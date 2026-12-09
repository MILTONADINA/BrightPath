//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_attendance_biometric_denied_details_dto.g.dart';

/// TertiaryAttendanceBiometricDeniedDetailsDto
///
/// Properties:
/// * [missing] - Every unapproved prerequisite decision, named
@BuiltValue()
abstract class TertiaryAttendanceBiometricDeniedDetailsDto
    implements
        Built<
          TertiaryAttendanceBiometricDeniedDetailsDto,
          TertiaryAttendanceBiometricDeniedDetailsDtoBuilder
        > {
  /// Every unapproved prerequisite decision, named
  @BuiltValueField(wireName: r'missing')
  BuiltList<String> get missing;

  TertiaryAttendanceBiometricDeniedDetailsDto._();

  factory TertiaryAttendanceBiometricDeniedDetailsDto([
    void updates(TertiaryAttendanceBiometricDeniedDetailsDtoBuilder b),
  ]) = _$TertiaryAttendanceBiometricDeniedDetailsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryAttendanceBiometricDeniedDetailsDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryAttendanceBiometricDeniedDetailsDto>
  get serializer => _$TertiaryAttendanceBiometricDeniedDetailsDtoSerializer();
}

class _$TertiaryAttendanceBiometricDeniedDetailsDtoSerializer
    implements
        PrimitiveSerializer<TertiaryAttendanceBiometricDeniedDetailsDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryAttendanceBiometricDeniedDetailsDto,
    _$TertiaryAttendanceBiometricDeniedDetailsDto,
  ];

  @override
  final String wireName = r'TertiaryAttendanceBiometricDeniedDetailsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryAttendanceBiometricDeniedDetailsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'missing';
    yield serializers.serialize(
      object.missing,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryAttendanceBiometricDeniedDetailsDto object, {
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
    required TertiaryAttendanceBiometricDeniedDetailsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'missing':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.missing.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryAttendanceBiometricDeniedDetailsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryAttendanceBiometricDeniedDetailsDtoBuilder();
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
