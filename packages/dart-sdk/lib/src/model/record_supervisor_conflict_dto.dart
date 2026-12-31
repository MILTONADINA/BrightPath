//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_supervisor_conflict_dto.g.dart';

/// RecordSupervisorConflictDto
///
/// Properties:
/// * [personId] - Learner or staff record of the same school
@BuiltValue()
abstract class RecordSupervisorConflictDto
    implements
        Built<RecordSupervisorConflictDto, RecordSupervisorConflictDtoBuilder> {
  /// Learner or staff record of the same school
  @BuiltValueField(wireName: r'person_id')
  String get personId;

  RecordSupervisorConflictDto._();

  factory RecordSupervisorConflictDto(
          [void updates(RecordSupervisorConflictDtoBuilder b)]) =
      _$RecordSupervisorConflictDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordSupervisorConflictDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordSupervisorConflictDto> get serializer =>
      _$RecordSupervisorConflictDtoSerializer();
}

class _$RecordSupervisorConflictDtoSerializer
    implements PrimitiveSerializer<RecordSupervisorConflictDto> {
  @override
  final Iterable<Type> types = const [
    RecordSupervisorConflictDto,
    _$RecordSupervisorConflictDto
  ];

  @override
  final String wireName = r'RecordSupervisorConflictDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordSupervisorConflictDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'person_id';
    yield serializers.serialize(
      object.personId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordSupervisorConflictDto object, {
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
    required RecordSupervisorConflictDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'person_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.personId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordSupervisorConflictDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordSupervisorConflictDtoBuilder();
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
