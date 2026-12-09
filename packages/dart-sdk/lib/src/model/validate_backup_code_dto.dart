//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'validate_backup_code_dto.g.dart';

/// ValidateBackupCodeDto
///
/// Properties:
/// * [code] - A single-use MFA backup recovery code
@BuiltValue()
abstract class ValidateBackupCodeDto
    implements Built<ValidateBackupCodeDto, ValidateBackupCodeDtoBuilder> {
  /// A single-use MFA backup recovery code
  @BuiltValueField(wireName: r'code')
  String get code;

  ValidateBackupCodeDto._();

  factory ValidateBackupCodeDto([
    void updates(ValidateBackupCodeDtoBuilder b),
  ]) = _$ValidateBackupCodeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ValidateBackupCodeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ValidateBackupCodeDto> get serializer =>
      _$ValidateBackupCodeDtoSerializer();
}

class _$ValidateBackupCodeDtoSerializer
    implements PrimitiveSerializer<ValidateBackupCodeDto> {
  @override
  final Iterable<Type> types = const [
    ValidateBackupCodeDto,
    _$ValidateBackupCodeDto,
  ];

  @override
  final String wireName = r'ValidateBackupCodeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ValidateBackupCodeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'code';
    yield serializers.serialize(
      object.code,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ValidateBackupCodeDto object, {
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
    required ValidateBackupCodeDtoBuilder result,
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ValidateBackupCodeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ValidateBackupCodeDtoBuilder();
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
