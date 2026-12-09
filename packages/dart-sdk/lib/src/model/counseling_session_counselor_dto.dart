//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/counseling_session_counselor_user_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'counseling_session_counselor_dto.g.dart';

/// CounselingSessionCounselorDto
///
/// Properties:
/// * [deletedAt]
/// * [users]
@BuiltValue()
abstract class CounselingSessionCounselorDto
    implements
        Built<
          CounselingSessionCounselorDto,
          CounselingSessionCounselorDtoBuilder
        > {
  @BuiltValueField(wireName: r'deleted_at')
  DateTime? get deletedAt;

  @BuiltValueField(wireName: r'users')
  CounselingSessionCounselorUserDto? get users;

  CounselingSessionCounselorDto._();

  factory CounselingSessionCounselorDto([
    void updates(CounselingSessionCounselorDtoBuilder b),
  ]) = _$CounselingSessionCounselorDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CounselingSessionCounselorDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CounselingSessionCounselorDto> get serializer =>
      _$CounselingSessionCounselorDtoSerializer();
}

class _$CounselingSessionCounselorDtoSerializer
    implements PrimitiveSerializer<CounselingSessionCounselorDto> {
  @override
  final Iterable<Type> types = const [
    CounselingSessionCounselorDto,
    _$CounselingSessionCounselorDto,
  ];

  @override
  final String wireName = r'CounselingSessionCounselorDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CounselingSessionCounselorDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'deleted_at';
    yield object.deletedAt == null
        ? null
        : serializers.serialize(
            object.deletedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'users';
    yield object.users == null
        ? null
        : serializers.serialize(
            object.users,
            specifiedType: const FullType.nullable(
              CounselingSessionCounselorUserDto,
            ),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    CounselingSessionCounselorDto object, {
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
    required CounselingSessionCounselorDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'deleted_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.deletedAt = valueDes;
          break;
        case r'users':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      CounselingSessionCounselorUserDto,
                    ),
                  )
                  as CounselingSessionCounselorUserDto?;
          if (valueDes == null) continue;
          result.users.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CounselingSessionCounselorDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CounselingSessionCounselorDtoBuilder();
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
