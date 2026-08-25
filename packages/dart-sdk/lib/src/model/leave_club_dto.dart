//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'leave_club_dto.g.dart';

/// LeaveClubDto
///
/// Properties:
/// * [clubId] - Club identifier
/// * [studentId] - Student identifier
@BuiltValue()
abstract class LeaveClubDto
    implements Built<LeaveClubDto, LeaveClubDtoBuilder> {
  /// Club identifier
  @BuiltValueField(wireName: r'club_id')
  String get clubId;

  /// Student identifier
  @BuiltValueField(wireName: r'student_id')
  String? get studentId;

  LeaveClubDto._();

  factory LeaveClubDto([void updates(LeaveClubDtoBuilder b)]) = _$LeaveClubDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LeaveClubDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LeaveClubDto> get serializer => _$LeaveClubDtoSerializer();
}

class _$LeaveClubDtoSerializer implements PrimitiveSerializer<LeaveClubDto> {
  @override
  final Iterable<Type> types = const [LeaveClubDto, _$LeaveClubDto];

  @override
  final String wireName = r'LeaveClubDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LeaveClubDto object, {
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
    LeaveClubDto object, {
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
    required LeaveClubDtoBuilder result,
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
  LeaveClubDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LeaveClubDtoBuilder();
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
