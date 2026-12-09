//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'correct_logbook_entry_dto.g.dart';

/// CorrectLogbookEntryDto
///
/// Properties:
/// * [entryVersion] - The entry version the learner read; a stale value is refused with PLACEMENT.ENTRY_VERSION.STALE
/// * [intentId] - Client intent identity; a retry with the same value returns the superseding entry
/// * [entryDate] - Corrected entry date (ISO 8601)
/// * [activitiesDescription]
/// * [skillsLearned]
/// * [hoursWorked]
/// * [weekNumber]
@BuiltValue()
abstract class CorrectLogbookEntryDto
    implements Built<CorrectLogbookEntryDto, CorrectLogbookEntryDtoBuilder> {
  /// The entry version the learner read; a stale value is refused with PLACEMENT.ENTRY_VERSION.STALE
  @BuiltValueField(wireName: r'entry_version')
  num get entryVersion;

  /// Client intent identity; a retry with the same value returns the superseding entry
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Corrected entry date (ISO 8601)
  @BuiltValueField(wireName: r'entry_date')
  String get entryDate;

  @BuiltValueField(wireName: r'activities_description')
  String get activitiesDescription;

  @BuiltValueField(wireName: r'skills_learned')
  String? get skillsLearned;

  @BuiltValueField(wireName: r'hours_worked')
  num? get hoursWorked;

  @BuiltValueField(wireName: r'week_number')
  num? get weekNumber;

  CorrectLogbookEntryDto._();

  factory CorrectLogbookEntryDto([
    void updates(CorrectLogbookEntryDtoBuilder b),
  ]) = _$CorrectLogbookEntryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CorrectLogbookEntryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CorrectLogbookEntryDto> get serializer =>
      _$CorrectLogbookEntryDtoSerializer();
}

class _$CorrectLogbookEntryDtoSerializer
    implements PrimitiveSerializer<CorrectLogbookEntryDto> {
  @override
  final Iterable<Type> types = const [
    CorrectLogbookEntryDto,
    _$CorrectLogbookEntryDto,
  ];

  @override
  final String wireName = r'CorrectLogbookEntryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CorrectLogbookEntryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'entry_version';
    yield serializers.serialize(
      object.entryVersion,
      specifiedType: const FullType(num),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'entry_date';
    yield serializers.serialize(
      object.entryDate,
      specifiedType: const FullType(String),
    );
    yield r'activities_description';
    yield serializers.serialize(
      object.activitiesDescription,
      specifiedType: const FullType(String),
    );
    if (object.skillsLearned != null) {
      yield r'skills_learned';
      yield serializers.serialize(
        object.skillsLearned,
        specifiedType: const FullType(String),
      );
    }
    if (object.hoursWorked != null) {
      yield r'hours_worked';
      yield serializers.serialize(
        object.hoursWorked,
        specifiedType: const FullType(num),
      );
    }
    if (object.weekNumber != null) {
      yield r'week_number';
      yield serializers.serialize(
        object.weekNumber,
        specifiedType: const FullType(num),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CorrectLogbookEntryDto object, {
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
    required CorrectLogbookEntryDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'entry_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.entryVersion = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'entry_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.entryDate = valueDes;
          break;
        case r'activities_description':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.activitiesDescription = valueDes;
          break;
        case r'skills_learned':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.skillsLearned = valueDes;
          break;
        case r'hours_worked':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.hoursWorked = valueDes;
          break;
        case r'week_number':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.weekNumber = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CorrectLogbookEntryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CorrectLogbookEntryDtoBuilder();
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
