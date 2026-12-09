//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_logbook_entries_dto.g.dart';

/// CreateLogbookEntriesDto
///
/// Properties:
/// * [attachmentId] - Industry attachment ID
/// * [entryDate] - Entry date
/// * [activitiesDescription] - Activities performed (required)
/// * [skillsLearned] - Skills learned
/// * [hoursWorked] - Hours worked (0-24)
/// * [weekNumber] - Week number
/// * [supervisorComments] - Supervisor comments
@BuiltValue()
abstract class CreateLogbookEntriesDto
    implements Built<CreateLogbookEntriesDto, CreateLogbookEntriesDtoBuilder> {
  /// Industry attachment ID
  @BuiltValueField(wireName: r'attachment_id')
  String get attachmentId;

  /// Entry date
  @BuiltValueField(wireName: r'entry_date')
  String get entryDate;

  /// Activities performed (required)
  @BuiltValueField(wireName: r'activities_description')
  String get activitiesDescription;

  /// Skills learned
  @BuiltValueField(wireName: r'skills_learned')
  String? get skillsLearned;

  /// Hours worked (0-24)
  @BuiltValueField(wireName: r'hours_worked')
  num? get hoursWorked;

  /// Week number
  @BuiltValueField(wireName: r'week_number')
  num? get weekNumber;

  /// Supervisor comments
  @BuiltValueField(wireName: r'supervisor_comments')
  String? get supervisorComments;

  CreateLogbookEntriesDto._();

  factory CreateLogbookEntriesDto([
    void updates(CreateLogbookEntriesDtoBuilder b),
  ]) = _$CreateLogbookEntriesDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateLogbookEntriesDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateLogbookEntriesDto> get serializer =>
      _$CreateLogbookEntriesDtoSerializer();
}

class _$CreateLogbookEntriesDtoSerializer
    implements PrimitiveSerializer<CreateLogbookEntriesDto> {
  @override
  final Iterable<Type> types = const [
    CreateLogbookEntriesDto,
    _$CreateLogbookEntriesDto,
  ];

  @override
  final String wireName = r'CreateLogbookEntriesDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateLogbookEntriesDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'attachment_id';
    yield serializers.serialize(
      object.attachmentId,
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
    if (object.supervisorComments != null) {
      yield r'supervisor_comments';
      yield serializers.serialize(
        object.supervisorComments,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateLogbookEntriesDto object, {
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
    required CreateLogbookEntriesDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'attachment_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.attachmentId = valueDes;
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
        case r'supervisor_comments':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.supervisorComments = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateLogbookEntriesDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateLogbookEntriesDtoBuilder();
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
