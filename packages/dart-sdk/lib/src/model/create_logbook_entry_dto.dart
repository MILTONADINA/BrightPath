//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_logbook_entry_dto.g.dart';

/// CreateLogbookEntryDto
///
/// Properties:
/// * [entryDate] - Entry date
/// * [activities] - Activities performed
/// * [skillsLearned] - Skills learned
/// * [challenges] - Challenges faced
/// * [supervisorComments] - Supervisor comments
/// * [hours] - Hours worked
@BuiltValue()
abstract class CreateLogbookEntryDto implements Built<CreateLogbookEntryDto, CreateLogbookEntryDtoBuilder> {
  /// Entry date
  @BuiltValueField(wireName: r'entry_date')
  String get entryDate;

  /// Activities performed
  @BuiltValueField(wireName: r'activities')
  String? get activities;

  /// Skills learned
  @BuiltValueField(wireName: r'skills_learned')
  String? get skillsLearned;

  /// Challenges faced
  @BuiltValueField(wireName: r'challenges')
  String? get challenges;

  /// Supervisor comments
  @BuiltValueField(wireName: r'supervisor_comments')
  String? get supervisorComments;

  /// Hours worked
  @BuiltValueField(wireName: r'hours')
  num? get hours;

  CreateLogbookEntryDto._();

  factory CreateLogbookEntryDto([void updates(CreateLogbookEntryDtoBuilder b)]) = _$CreateLogbookEntryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateLogbookEntryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateLogbookEntryDto> get serializer => _$CreateLogbookEntryDtoSerializer();
}

class _$CreateLogbookEntryDtoSerializer implements PrimitiveSerializer<CreateLogbookEntryDto> {
  @override
  final Iterable<Type> types = const [CreateLogbookEntryDto, _$CreateLogbookEntryDto];

  @override
  final String wireName = r'CreateLogbookEntryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateLogbookEntryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'entry_date';
    yield serializers.serialize(
      object.entryDate,
      specifiedType: const FullType(String),
    );
    if (object.activities != null) {
      yield r'activities';
      yield serializers.serialize(
        object.activities,
        specifiedType: const FullType(String),
      );
    }
    if (object.skillsLearned != null) {
      yield r'skills_learned';
      yield serializers.serialize(
        object.skillsLearned,
        specifiedType: const FullType(String),
      );
    }
    if (object.challenges != null) {
      yield r'challenges';
      yield serializers.serialize(
        object.challenges,
        specifiedType: const FullType(String),
      );
    }
    if (object.supervisorComments != null) {
      yield r'supervisor_comments';
      yield serializers.serialize(
        object.supervisorComments,
        specifiedType: const FullType(String),
      );
    }
    if (object.hours != null) {
      yield r'hours';
      yield serializers.serialize(
        object.hours,
        specifiedType: const FullType(num),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateLogbookEntryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object, specifiedType: specifiedType).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required CreateLogbookEntryDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'entry_date':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.entryDate = valueDes;
          break;
        case r'activities':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.activities = valueDes;
          break;
        case r'skills_learned':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.skillsLearned = valueDes;
          break;
        case r'challenges':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.challenges = valueDes;
          break;
        case r'supervisor_comments':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.supervisorComments = valueDes;
          break;
        case r'hours':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.hours = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateLogbookEntryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateLogbookEntryDtoBuilder();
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

