//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/statement_student_profile_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'statement_student_response_dto.g.dart';

/// StatementStudentResponseDto
///
/// Properties:
/// * [id]
/// * [admissionNumber]
/// * [profiles]
@BuiltValue()
abstract class StatementStudentResponseDto
    implements
        Built<StatementStudentResponseDto, StatementStudentResponseDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'admission_number')
  String get admissionNumber;

  @BuiltValueField(wireName: r'profiles')
  StatementStudentProfileResponseDto get profiles;

  StatementStudentResponseDto._();

  factory StatementStudentResponseDto(
          [void updates(StatementStudentResponseDtoBuilder b)]) =
      _$StatementStudentResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StatementStudentResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StatementStudentResponseDto> get serializer =>
      _$StatementStudentResponseDtoSerializer();
}

class _$StatementStudentResponseDtoSerializer
    implements PrimitiveSerializer<StatementStudentResponseDto> {
  @override
  final Iterable<Type> types = const [
    StatementStudentResponseDto,
    _$StatementStudentResponseDto
  ];

  @override
  final String wireName = r'StatementStudentResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StatementStudentResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'admission_number';
    yield serializers.serialize(
      object.admissionNumber,
      specifiedType: const FullType(String),
    );
    yield r'profiles';
    yield serializers.serialize(
      object.profiles,
      specifiedType: const FullType(StatementStudentProfileResponseDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StatementStudentResponseDto object, {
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
    required StatementStudentResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'admission_number':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.admissionNumber = valueDes;
          break;
        case r'profiles':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(StatementStudentProfileResponseDto),
          ) as StatementStudentProfileResponseDto;
          result.profiles.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StatementStudentResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StatementStudentResponseDtoBuilder();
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
