//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'statement_student_profile_response_dto.g.dart';

/// StatementStudentProfileResponseDto
///
/// Properties:
/// * [fullName]
/// * [email]
/// * [schoolId]
@BuiltValue()
abstract class StatementStudentProfileResponseDto
    implements
        Built<StatementStudentProfileResponseDto,
            StatementStudentProfileResponseDtoBuilder> {
  @BuiltValueField(wireName: r'full_name')
  String get fullName;

  @BuiltValueField(wireName: r'email')
  String get email;

  @BuiltValueField(wireName: r'school_id')
  String? get schoolId;

  StatementStudentProfileResponseDto._();

  factory StatementStudentProfileResponseDto(
          [void updates(StatementStudentProfileResponseDtoBuilder b)]) =
      _$StatementStudentProfileResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StatementStudentProfileResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StatementStudentProfileResponseDto> get serializer =>
      _$StatementStudentProfileResponseDtoSerializer();
}

class _$StatementStudentProfileResponseDtoSerializer
    implements PrimitiveSerializer<StatementStudentProfileResponseDto> {
  @override
  final Iterable<Type> types = const [
    StatementStudentProfileResponseDto,
    _$StatementStudentProfileResponseDto
  ];

  @override
  final String wireName = r'StatementStudentProfileResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StatementStudentProfileResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'full_name';
    yield serializers.serialize(
      object.fullName,
      specifiedType: const FullType(String),
    );
    yield r'email';
    yield serializers.serialize(
      object.email,
      specifiedType: const FullType(String),
    );
    yield r'school_id';
    yield object.schoolId == null
        ? null
        : serializers.serialize(
            object.schoolId,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    StatementStudentProfileResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required StatementStudentProfileResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'full_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.fullName = valueDes;
          break;
        case r'email':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.email = valueDes;
          break;
        case r'school_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.schoolId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StatementStudentProfileResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StatementStudentProfileResponseDtoBuilder();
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
