//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'check_slot_conflicts_dto.g.dart';

/// CheckSlotConflictsDto
///
/// Properties:
/// * [classSectionId] - Class section ID
/// * [dayOfWeek] - Day of week
/// * [startTime] - Start time (HH:MM)
/// * [endTime] - End time (HH:MM)
/// * [teacherId] - Teacher ID
/// * [excludeEntryId] - Exclude entry ID
@BuiltValue()
abstract class CheckSlotConflictsDto
    implements Built<CheckSlotConflictsDto, CheckSlotConflictsDtoBuilder> {
  /// Class section ID
  @BuiltValueField(wireName: r'class_section_id')
  String get classSectionId;

  /// Day of week
  @BuiltValueField(wireName: r'day_of_week')
  String get dayOfWeek;

  /// Start time (HH:MM)
  @BuiltValueField(wireName: r'start_time')
  String get startTime;

  /// End time (HH:MM)
  @BuiltValueField(wireName: r'end_time')
  String get endTime;

  /// Teacher ID
  @BuiltValueField(wireName: r'teacher_id')
  String? get teacherId;

  /// Exclude entry ID
  @BuiltValueField(wireName: r'excludeEntryId')
  String? get excludeEntryId;

  CheckSlotConflictsDto._();

  factory CheckSlotConflictsDto([
    void updates(CheckSlotConflictsDtoBuilder b),
  ]) = _$CheckSlotConflictsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CheckSlotConflictsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CheckSlotConflictsDto> get serializer =>
      _$CheckSlotConflictsDtoSerializer();
}

class _$CheckSlotConflictsDtoSerializer
    implements PrimitiveSerializer<CheckSlotConflictsDto> {
  @override
  final Iterable<Type> types = const [
    CheckSlotConflictsDto,
    _$CheckSlotConflictsDto,
  ];

  @override
  final String wireName = r'CheckSlotConflictsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CheckSlotConflictsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'class_section_id';
    yield serializers.serialize(
      object.classSectionId,
      specifiedType: const FullType(String),
    );
    yield r'day_of_week';
    yield serializers.serialize(
      object.dayOfWeek,
      specifiedType: const FullType(String),
    );
    yield r'start_time';
    yield serializers.serialize(
      object.startTime,
      specifiedType: const FullType(String),
    );
    yield r'end_time';
    yield serializers.serialize(
      object.endTime,
      specifiedType: const FullType(String),
    );
    if (object.teacherId != null) {
      yield r'teacher_id';
      yield serializers.serialize(
        object.teacherId,
        specifiedType: const FullType(String),
      );
    }
    if (object.excludeEntryId != null) {
      yield r'excludeEntryId';
      yield serializers.serialize(
        object.excludeEntryId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CheckSlotConflictsDto object, {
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
    required CheckSlotConflictsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'class_section_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.classSectionId = valueDes;
          break;
        case r'day_of_week':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.dayOfWeek = valueDes;
          break;
        case r'start_time':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.startTime = valueDes;
          break;
        case r'end_time':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.endTime = valueDes;
          break;
        case r'teacher_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.teacherId = valueDes;
          break;
        case r'excludeEntryId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.excludeEntryId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CheckSlotConflictsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CheckSlotConflictsDtoBuilder();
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
