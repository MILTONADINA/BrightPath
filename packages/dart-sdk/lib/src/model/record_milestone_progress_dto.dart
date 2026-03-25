//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_milestone_progress_dto.g.dart';

/// RecordMilestoneProgressDto
///
/// Properties:
/// * [studentId] - Student identifier
/// * [milestoneId] - Milestone identifier
/// * [status] - Milestone status
/// * [notes] - Notes on milestone progress
/// * [achievedDate] - Date milestone was achieved
/// * [observedDate] - Date milestone was observed
@BuiltValue()
abstract class RecordMilestoneProgressDto implements Built<RecordMilestoneProgressDto, RecordMilestoneProgressDtoBuilder> {
  /// Student identifier
  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  /// Milestone identifier
  @BuiltValueField(wireName: r'milestone_id')
  String get milestoneId;

  /// Milestone status
  @BuiltValueField(wireName: r'status')
  String get status;

  /// Notes on milestone progress
  @BuiltValueField(wireName: r'notes')
  String? get notes;

  /// Date milestone was achieved
  @BuiltValueField(wireName: r'achieved_date')
  String? get achievedDate;

  /// Date milestone was observed
  @BuiltValueField(wireName: r'observed_date')
  String? get observedDate;

  RecordMilestoneProgressDto._();

  factory RecordMilestoneProgressDto([void updates(RecordMilestoneProgressDtoBuilder b)]) = _$RecordMilestoneProgressDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordMilestoneProgressDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordMilestoneProgressDto> get serializer => _$RecordMilestoneProgressDtoSerializer();
}

class _$RecordMilestoneProgressDtoSerializer implements PrimitiveSerializer<RecordMilestoneProgressDto> {
  @override
  final Iterable<Type> types = const [RecordMilestoneProgressDto, _$RecordMilestoneProgressDto];

  @override
  final String wireName = r'RecordMilestoneProgressDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordMilestoneProgressDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'milestone_id';
    yield serializers.serialize(
      object.milestoneId,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(String),
    );
    if (object.notes != null) {
      yield r'notes';
      yield serializers.serialize(
        object.notes,
        specifiedType: const FullType(String),
      );
    }
    if (object.achievedDate != null) {
      yield r'achieved_date';
      yield serializers.serialize(
        object.achievedDate,
        specifiedType: const FullType(String),
      );
    }
    if (object.observedDate != null) {
      yield r'observed_date';
      yield serializers.serialize(
        object.observedDate,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordMilestoneProgressDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object, specifiedType: specifiedType).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required RecordMilestoneProgressDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'student_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.studentId = valueDes;
          break;
        case r'milestone_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.milestoneId = valueDes;
          break;
        case r'status':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.status = valueDes;
          break;
        case r'notes':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.notes = valueDes;
          break;
        case r'achieved_date':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.achievedDate = valueDes;
          break;
        case r'observed_date':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.observedDate = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordMilestoneProgressDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordMilestoneProgressDtoBuilder();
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

