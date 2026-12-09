//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'counseling_session_counselor_user_dto.g.dart';

/// CounselingSessionCounselorUserDto
///
/// Properties:
/// * [firstName]
/// * [lastName]
@BuiltValue()
abstract class CounselingSessionCounselorUserDto
    implements
        Built<
          CounselingSessionCounselorUserDto,
          CounselingSessionCounselorUserDtoBuilder
        > {
  @BuiltValueField(wireName: r'first_name')
  String? get firstName;

  @BuiltValueField(wireName: r'last_name')
  String? get lastName;

  CounselingSessionCounselorUserDto._();

  factory CounselingSessionCounselorUserDto([
    void updates(CounselingSessionCounselorUserDtoBuilder b),
  ]) = _$CounselingSessionCounselorUserDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CounselingSessionCounselorUserDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CounselingSessionCounselorUserDto> get serializer =>
      _$CounselingSessionCounselorUserDtoSerializer();
}

class _$CounselingSessionCounselorUserDtoSerializer
    implements PrimitiveSerializer<CounselingSessionCounselorUserDto> {
  @override
  final Iterable<Type> types = const [
    CounselingSessionCounselorUserDto,
    _$CounselingSessionCounselorUserDto,
  ];

  @override
  final String wireName = r'CounselingSessionCounselorUserDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CounselingSessionCounselorUserDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'first_name';
    yield object.firstName == null
        ? null
        : serializers.serialize(
            object.firstName,
            specifiedType: const FullType.nullable(String),
          );
    yield r'last_name';
    yield object.lastName == null
        ? null
        : serializers.serialize(
            object.lastName,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    CounselingSessionCounselorUserDto object, {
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
    required CounselingSessionCounselorUserDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'first_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.firstName = valueDes;
          break;
        case r'last_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.lastName = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CounselingSessionCounselorUserDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CounselingSessionCounselorUserDtoBuilder();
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
