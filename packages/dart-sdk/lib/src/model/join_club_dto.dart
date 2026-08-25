//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'join_club_dto.g.dart';

/// JoinClubDto
///
/// Properties:
/// * [clubId] - Club identifier
/// * [studentId] - Student identifier
@BuiltValue()
abstract class JoinClubDto implements Built<JoinClubDto, JoinClubDtoBuilder> {
  /// Club identifier
  @BuiltValueField(wireName: r'club_id')
  String get clubId;

  /// Student identifier
  @BuiltValueField(wireName: r'student_id')
  String? get studentId;

  JoinClubDto._();

  factory JoinClubDto([void updates(JoinClubDtoBuilder b)]) = _$JoinClubDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(JoinClubDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<JoinClubDto> get serializer => _$JoinClubDtoSerializer();
}

class _$JoinClubDtoSerializer implements PrimitiveSerializer<JoinClubDto> {
  @override
  final Iterable<Type> types = const [JoinClubDto, _$JoinClubDto];

  @override
  final String wireName = r'JoinClubDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    JoinClubDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'club_id';
    yield serializers.serialize(
      object.clubId,
      specifiedType: const FullType(String),
    );
    if (object.studentId != null) {
      yield r'student_id';
      yield serializers.serialize(
        object.studentId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    JoinClubDto object, {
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
    required JoinClubDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'club_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.clubId = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  JoinClubDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = JoinClubDtoBuilder();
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
