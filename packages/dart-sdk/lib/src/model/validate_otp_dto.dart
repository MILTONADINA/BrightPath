//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'validate_otp_dto.g.dart';

/// ValidateOtpDto
///
/// Properties:
/// * [parentId]
/// * [studentId]
/// * [code] - OTP code to validate
@BuiltValue()
abstract class ValidateOtpDto
    implements Built<ValidateOtpDto, ValidateOtpDtoBuilder> {
  @BuiltValueField(wireName: r'parent_id')
  String get parentId;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  /// OTP code to validate
  @BuiltValueField(wireName: r'code')
  String get code;

  ValidateOtpDto._();

  factory ValidateOtpDto([void updates(ValidateOtpDtoBuilder b)]) =
      _$ValidateOtpDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ValidateOtpDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ValidateOtpDto> get serializer =>
      _$ValidateOtpDtoSerializer();
}

class _$ValidateOtpDtoSerializer
    implements PrimitiveSerializer<ValidateOtpDto> {
  @override
  final Iterable<Type> types = const [ValidateOtpDto, _$ValidateOtpDto];

  @override
  final String wireName = r'ValidateOtpDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ValidateOtpDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'parent_id';
    yield serializers.serialize(
      object.parentId,
      specifiedType: const FullType(String),
    );
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'code';
    yield serializers.serialize(
      object.code,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ValidateOtpDto object, {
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
    required ValidateOtpDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'parent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.parentId = valueDes;
          break;
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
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
  ValidateOtpDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ValidateOtpDtoBuilder();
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
